import { prisma } from "@/lib/db";
import { requireConversation, requireUser } from "@/lib/auth";
import { handleError, json, readJson } from "@/lib/http";
import { chatSchema } from "@/lib/validation";
import { LlmError, streamGemini, type ChatTurn } from "@/lib/gemini";
import { rankChunks } from "@/lib/rag";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HISTORY_LIMIT = 30; // messages sent to the model for context

async function buildDocumentContext(conversationId: string, question: string): Promise<string | null> {
  const docs = await prisma.document.findMany({
    where: { conversationId },
    select: { fileName: true, chunks: { orderBy: { idx: "asc" }, select: { idx: true, text: true } } },
  });
  const all = docs.flatMap((d) => d.chunks.map((c) => ({ fileName: d.fileName, idx: c.idx, text: c.text })));
  if (!all.length) return null;
  const top = rankChunks(question, all, 6);
  const body = top.map((c, i) => `[Excerpt ${i + 1} from "${c.fileName}"]\n${c.text}`).join("\n\n");
  return `The user has uploaded PDF document(s). Use these excerpts when relevant to the question:\n\n${body}`;
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const input = chatSchema.parse(await readJson(req));
    const convo = await requireConversation(user.id, input.conversationId);

    let question: string;
    if (input.regenerate) {
      const last = await prisma.message.findFirst({ where: { conversationId: convo.id }, orderBy: { createdAt: "desc" } });
      if (!last) return json({ error: "There is nothing to regenerate yet." }, 400);
      if (last.role === "assistant") await prisma.message.delete({ where: { id: last.id } });
      const lastUser = await prisma.message.findFirst({ where: { conversationId: convo.id, role: "user" }, orderBy: { createdAt: "desc" } });
      if (!lastUser) return json({ error: "There is nothing to regenerate yet." }, 400);
      question = lastUser.content;
    } else {
      question = input.message!;
      await prisma.message.create({ data: { conversationId: convo.id, role: "user", content: question } });
      if (convo.title === "New chat") {
        const title = question.replace(/\s+/g, " ").slice(0, 48) + (question.length > 48 ? "…" : "");
        await prisma.conversation.update({ where: { id: convo.id }, data: { title } });
      }
    }

    const recent = await prisma.message.findMany({
      where: { conversationId: convo.id },
      orderBy: { createdAt: "desc" },
      take: HISTORY_LIMIT,
      select: { role: true, content: true },
    });
    const turns: ChatTurn[] = recent.reverse().map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
    if (input.translateOnly && input.language) {
      const latestUserTurn = [...turns].reverse().find((turn) => turn.role === "user");
      if (latestUserTurn) latestUserTurn.content = `Translate the following text into ${input.language}. Return only the translation, preserving the original meaning and formatting:\n\n${question}`;
    }
    const documentContext = await buildDocumentContext(convo.id, question);
    const languageContext = input.language ? `Respond in ${input.language}, unless the user explicitly requests another language.` : null;
    const answerStyle = input.simpleAnswers ? "Explain in simple, student-friendly language. Break difficult ideas into short steps and briefly define important terms." : null;
    const sourceInstruction = input.sourceOnly
      ? documentContext
        ? "Answer using only the provided uploaded-document excerpts. Do not add outside facts. If the excerpts do not contain the answer, clearly say that the uploaded sources do not provide it."
        : "The user selected uploaded-sources-only mode, but no readable PDF source is attached. Briefly explain that they need to upload a PDF before you can answer from sources; do not answer from general knowledge."
      : null;
    const context = [documentContext, languageContext, answerStyle, sourceInstruction].filter(Boolean).join("\n\n") || null;

    const abort = new AbortController();
    req.signal.addEventListener("abort", () => abort.abort());

    const gen = streamGemini(turns, context, abort.signal);
    let first: IteratorResult<string>;
    try {
      first = await gen.next(); // surfaces API-key / rate-limit errors as proper HTTP errors
    } catch (e) {
      if (e instanceof LlmError) return json({ error: e.message }, e.status);
      if ((e as Error).name === "AbortError") return json({ error: "Request cancelled." }, 499);
      throw e;
    }

    const encoder = new TextEncoder();
    let full = "";
    const stream = new ReadableStream({
      async start(controller) {
        const save = async () => {
          if (full.trim()) {
            await prisma.message.create({ data: { conversationId: convo.id, role: "assistant", content: full } });
            await prisma.conversation.update({ where: { id: convo.id }, data: { updatedAt: new Date() } });
          }
        };
        try {
          if (!first.done) {
            full += first.value;
            controller.enqueue(encoder.encode(first.value));
          }
          while (!first.done) {
            const n = await gen.next();
            if (n.done) break;
            full += n.value;
            controller.enqueue(encoder.encode(n.value));
          }
        } catch (e) {
          if ((e as Error).name !== "AbortError") {
            const msg = e instanceof LlmError ? e.message : "The connection to the AI service was interrupted.";
            const note = `\n\n> ⚠️ ${msg}`;
            full += note;
            try {
              controller.enqueue(encoder.encode(note));
            } catch {
              /* client gone */
            }
          }
        } finally {
          await save().catch((err) => console.error("[chat] failed to save reply", err));
          try {
            controller.close();
          } catch {
            /* already closed */
          }
        }
      },
      cancel() {
        abort.abort();
      },
    });

    return new Response(stream, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
    });
  } catch (e) {
    return handleError(e);
  }
}
