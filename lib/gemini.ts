import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import {
  ChatPromptTemplate,
  MessagesPlaceholder,
} from "@langchain/core/prompts";
import {
  AIMessage,
  HumanMessage,
} from "@langchain/core/messages";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export class LlmError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "LlmError";
  }
}

const SYSTEM_PROMPT = `You are StudyBuddy AI, a helpful, accurate and friendly educational AI assistant built as a college engineering project.
You can answer educational questions, explain mathematics step by step, write and explain code, summarize text, translate between languages and help with general knowledge.
Format answers in Markdown. Put code in fenced code blocks with a language tag. Be concise unless the user asks for detail.
If document excerpts are provided, answer from them and say so when the answer is not in the document.`;

function config() {
  const key = process.env.GEMINI_API_KEY?.trim();

  if (!key) {
    throw new LlmError(
      503,
      "The Gemini API key is not configured. Add GEMINI_API_KEY to your .env file and restart the server."
    );
  }

  const configuredModel = process.env.GEMINI_MODEL?.trim();
  const model =
    !configuredModel ||
    configuredModel === "gemini-3.8-flash" ||
    configuredModel === "gemini-2.5-flash" ||
    configuredModel === "gemini-2.0-flash"
      ? "gemini-3.1-flash-lite"
      : configuredModel;

  const base = (
    process.env.GEMINI_API_BASE?.trim() ||
    "https://generativelanguage.googleapis.com"
  ).replace(/\/$/, "");

  return { key, model, base };
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function friendlyError(error: unknown): LlmError {
  if (error instanceof LlmError) return error;

  const detail = getErrorMessage(error);
  console.error("[gemini] request failed:", detail);
  const lower = detail.toLowerCase();

  if (/aborterror|aborted/.test(lower)) {
    throw error;
  }

  if (/429|resource exhausted|rate limit/.test(lower)) {
    return new LlmError(
      429,
      "The AI service rate limit was reached. Please wait a minute and try again."
    );
  }

  if (/401|403|api key|unauthorized|permission denied/.test(lower)) {
    return new LlmError(
      503,
      "The Gemini API key was rejected. Check GEMINI_API_KEY in your .env file."
    );
  }

  if (/404|not found/.test(lower)) {
    return new LlmError(
      502,
      "The configured Gemini model was not found. Check GEMINI_MODEL in your .env file."
    );
  }

  if (/fetch failed|network|econnrefused|enotfound/.test(lower)) {
    return new LlmError(
      502,
      "Could not reach the AI service. Check your internet connection and try again."
    );
  }

  if (/400|invalid model|invalid argument/.test(lower)) {
    return new LlmError(
      502,
      "The Gemini model or request configuration is invalid. Set GEMINI_MODEL to gemini-3.1-flash-lite."
    );
  }

  if (/timeout|timed out|aborted/.test(lower)) {
    return new LlmError(
      504,
      "Gemini took too long to respond. Try a shorter question and try again."
    );
  }

  return new LlmError(
    502,
    "The AI service encountered an error. Please try again shortly."
  );
}

function extractText(content: unknown): string {
  if (typeof content === "string") return content;

  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;

        if (
          typeof part === "object" &&
          part !== null &&
          "text" in part &&
          typeof part.text === "string"
        ) {
          return part.text;
        }

        return "";
      })
      .join("");
  }

  return "";
}

/**
 * Streams Gemini responses through LangChain.
 * Keeps the existing streamGemini interface for the chat API.
 */
export async function* streamGemini(
  turns: ChatTurn[],
  extraContext: string | null,
  signal?: AbortSignal
): AsyncGenerator<string> {
  if (signal?.aborted) {
    throw new Error("The request was aborted.");
  }

  const { key, model, base } = config();

  const systemPrompt = extraContext
    ? `${SYSTEM_PROMPT}\n\n${extraContext}`
    : SYSTEM_PROMPT;

  const timeoutController = new AbortController();
  const IDLE_TIMEOUT_MS = 60_000;
  let timeout = setTimeout(() => timeoutController.abort(), IDLE_TIMEOUT_MS);
  const resetTimeout = () => {
    clearTimeout(timeout);
    timeout = setTimeout(() => timeoutController.abort(), IDLE_TIMEOUT_MS);
  };

  const combinedController = new AbortController();
  const forwardAbort = () => combinedController.abort();
  timeoutController.signal.addEventListener("abort", forwardAbort, { once: true });
  signal?.addEventListener("abort", forwardAbort, { once: true });
  if (signal?.aborted || timeoutController.signal.aborted) combinedController.abort();

  try {
    // 1. Initialize Gemini using LangChain.
    const llm = new ChatGoogleGenerativeAI({
      apiKey: key,
      model,
      temperature: 0.7,
      maxOutputTokens: 4096,
      maxRetries: 1,
      baseUrl: base,
      streaming: true,
    });

    // 2. Prepare conversation history.
    const history = turns.map((turn) =>
      turn.role === "assistant"
        ? new AIMessage(turn.content)
        : new HumanMessage(turn.content)
    );

    // 3. Create a LangChain prompt template.
    const prompt = ChatPromptTemplate.fromMessages([
      ["system", "{systemPrompt}"],
      new MessagesPlaceholder("history"),
    ]);

    // 4. Format the prompt with PDF context and conversation history.
    const messages = await prompt.formatMessages({
      systemPrompt,
      history,
    });

    // 5. Stream the Gemini response using LangChain.
    const stream = await llm.stream(messages, { signal: combinedController.signal });

    let produced = false;

    for await (const chunk of stream) {
      resetTimeout();
      if (combinedController.signal.aborted) {
        throw new Error(timeoutController.signal.aborted ? "Gemini request timed out." : "The request was aborted.");
      }

      const text = extractText(chunk.content);

      if (text) {
        produced = true;
        yield text;
      }
    }

    if (!produced) {
      throw new LlmError(
        502,
        "The AI returned no text. Try rephrasing your question."
      );
    }
  } catch (error) {
    if (timeoutController.signal.aborted && !signal?.aborted) {
      throw new LlmError(504, "Gemini took too long to respond. Try a shorter question and try again.");
    }
    if (
      signal?.aborted ||
      (error instanceof Error && error.name === "AbortError")
    ) {
      throw error;
    }

    throw friendlyError(error);
  } finally {
    clearTimeout(timeout);
  }
}
