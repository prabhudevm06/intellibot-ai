import { prisma } from "@/lib/db";
import { requireConversation, requireUser } from "@/lib/auth";
import { handleError, json } from "@/lib/http";

// Clear chat: removes all messages but keeps the conversation (and its documents).
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    await requireConversation(user.id, params.id);
    await prisma.message.deleteMany({ where: { conversationId: params.id } });
    await prisma.conversation.update({ where: { id: params.id }, data: { title: "New chat" } });
    return json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
