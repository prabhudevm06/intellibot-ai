import { prisma } from "@/lib/db";
import { requireConversation, requireUser } from "@/lib/auth";
import { handleError, json, readJson } from "@/lib/http";
import { renameSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";
type Ctx = { params: { id: string } };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    await requireConversation(user.id, params.id);
    const conversation = await prisma.conversation.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        title: true,
        messages: { orderBy: { createdAt: "asc" }, select: { id: true, role: true, content: true, createdAt: true } },
        documents: { orderBy: { createdAt: "asc" }, select: { id: true, fileName: true, pageCount: true, charCount: true } },
      },
    });
    return json({ conversation });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    await requireConversation(user.id, params.id);
    const { title } = renameSchema.parse(await readJson(req));
    const conversation = await prisma.conversation.update({
      where: { id: params.id },
      data: { title },
      select: { id: true, title: true, updatedAt: true },
    });
    return json({ conversation });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    const user = await requireUser();
    await requireConversation(user.id, params.id);
    await prisma.conversation.delete({ where: { id: params.id } });
    return json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
