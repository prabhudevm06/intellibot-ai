import { prisma } from "@/lib/db";
import { HttpError, requireConversation, requireUser } from "@/lib/auth";
import { handleError, json } from "@/lib/http";
import { extractPdfText, MAX_PDF_BYTES } from "@/lib/pdf";
import { chunkText } from "@/lib/rag";

export const runtime = "nodejs";
const MAX_DOCS_PER_CHAT = 5;

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    await requireConversation(user.id, params.id);

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new HttpError(400, "Upload must be multipart/form-data with a 'file' field.");
    }
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "No file was uploaded.");
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      throw new HttpError(415, "Only PDF files are supported.");
    }
    if (file.size === 0) throw new HttpError(400, "The uploaded file is empty.");
    if (file.size > MAX_PDF_BYTES) throw new HttpError(413, "PDF is too large (max 10 MB).");

    const count = await prisma.document.count({ where: { conversationId: params.id } });
    if (count >= MAX_DOCS_PER_CHAT) throw new HttpError(400, `You can attach at most ${MAX_DOCS_PER_CHAT} PDFs per chat.`);

    let text: string;
    let pages: number;
    try {
      ({ text, pages } = await extractPdfText(Buffer.from(await file.arrayBuffer())));
    } catch (e) {
      throw new HttpError(422, e instanceof Error && e.message.includes("not a valid PDF") ? e.message : "Could not read this PDF. It may be corrupted or password-protected.");
    }
    const chunks = chunkText(text);
    if (!chunks.length) {
      throw new HttpError(422, "No selectable text was found in this PDF (it may be a scanned image).");
    }

    const safeName = file.name.replace(/[^\w.\- ()]/g, "_").slice(0, 120);
    const doc = await prisma.document.create({
      data: {
        conversationId: params.id,
        fileName: safeName,
        pageCount: pages,
        charCount: text.length,
        chunks: { create: chunks.map((t, idx) => ({ idx, text: t })) },
      },
      select: { id: true, fileName: true, pageCount: true, charCount: true },
    });
    await prisma.conversation.update({ where: { id: params.id }, data: { updatedAt: new Date() } });
    return json({ document: doc }, 201);
  } catch (e) {
    return handleError(e);
  }
}
