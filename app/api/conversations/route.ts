import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { handleError, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 100);
    const conversations = await prisma.conversation.findMany({
      where: {
        userId: user.id,
        ...(q
          ? { OR: [{ title: { contains: q } }, { messages: { some: { content: { contains: q } } } }] }
          : {}),
      },
      orderBy: { updatedAt: "desc" },
      take: 100,
      select: { id: true, title: true, updatedAt: true },
    });
    return json({ conversations });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST() {
  try {
    const user = await requireUser();
    const conversation = await prisma.conversation.create({
      data: { userId: user.id },
      select: { id: true, title: true, updatedAt: true },
    });
    return json({ conversation }, 201);
  } catch (e) {
    return handleError(e);
  }
}
