import { prisma } from "@/lib/db";
import { requireConversation, requireUser } from "@/lib/auth";
import { handleError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireUser();
    const convo = await requireConversation(user.id, params.id);
    const messages = await prisma.message.findMany({ where: { conversationId: params.id }, orderBy: { createdAt: "asc" } });
    const format = new URL(req.url).searchParams.get("format") === "json" ? "json" : "md";
    const base = (convo.title || "conversation").replace(/[^\w\- ]/g, "").trim().replace(/\s+/g, "-").slice(0, 50) || "conversation";

    if (format === "json") {
      const body = JSON.stringify(
        { title: convo.title, exportedAt: new Date().toISOString(), messages: messages.map((m) => ({ role: m.role, content: m.content, createdAt: m.createdAt })) },
        null,
        2
      );
      return new Response(body, {
        headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="${base}.json"` },
      });
    }
    const md =
      `# ${convo.title}\n\n_Exported from StudyBuddy AI on ${new Date().toLocaleString("en-GB")}_\n\n` +
      messages.map((m) => `## ${m.role === "user" ? "You" : "StudyBuddy AI"}\n\n${m.content}\n`).join("\n");
    return new Response(md, {
      headers: { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename="${base}.md"` },
    });
  } catch (e) {
    return handleError(e);
  }
}
