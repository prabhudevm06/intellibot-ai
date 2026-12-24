import { prisma } from "@/lib/db";
import { HttpError, requireUser } from "@/lib/auth";
import { handleError, json } from "@/lib/http";

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    const doc = await prisma.document.findFirst({ where: { id: params.id, conversation: { userId: user.id } } });
    if (!doc) throw new HttpError(404, "Document not found.");
    await prisma.document.delete({ where: { id: doc.id } });
    return json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
