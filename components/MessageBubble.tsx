"use client";
import { Check, Copy, RefreshCw, Sparkles, User, Volume2, VolumeX } from "lucide-react";
import { useState } from "react";
import { Markdown } from "./Markdown";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export function TypingDots({ topic = "your topic" }: { topic?: string }) {
  return (
    <div className="flex min-h-8 items-center gap-3 py-1" role="status" aria-label={`StudyBuddy AI is thinking about ${topic}`}>
      <div className="relative flex h-7 w-7 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-brand-500/20" />
        <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-teal-400 text-white shadow-sm">
          <Sparkles size={13} />
        </span>
      </div>
      <div>
        <div className="text-xs font-medium text-[var(--muted)]">Thinking about {topic}</div>
        <div className="mt-1.5 flex items-center gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-1.5 w-1.5 animate-bounceDot rounded-full bg-brand-500" style={{ animationDelay: `${i * 0.16}s` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function MessageBubble({
  message,
  userName,
  streaming,
  canRegenerate,
  onRegenerate,
  onSpeak,
  speaking,
  topic,
}: {
  message: ChatMessage;
  userName: string;
  streaming: boolean;
  canRegenerate: boolean;
  onRegenerate: () => void;
  onSpeak: () => void;
  speaking: boolean;
  topic?: string;
}) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
      <div
        className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white ${isUser ? "bg-slate-600 dark:bg-slate-500" : "bg-gradient-to-br from-brand-500 to-teal-400"}`}
        title={isUser ? userName : "StudyBuddy AI"}
      >
        {isUser ? <User size={16} /> : <Sparkles size={16} />}
      </div>
      <div className={`min-w-0 max-w-[92%] sm:max-w-[88%] ${isUser ? "items-end" : ""}`}>
        <div
          className={
            isUser
              ? "whitespace-pre-wrap break-words rounded-2xl rounded-tr-md bg-brand-600 px-4 py-2.5 text-[0.95rem] leading-relaxed text-white"
              : "rounded-2xl rounded-tl-md border border-[var(--line)] bg-[var(--panel)] px-4 py-3"
          }
        >
          {isUser ? message.content : message.content ? <Markdown text={message.content} /> : <TypingDots topic={topic} />}
        </div>
        {!isUser && message.content && !streaming && (
          <div className="mt-1 flex gap-1">
            <button className="icon-btn" onClick={onSpeak} aria-label={speaking ? "Stop spoken reply" : "Read reply aloud"} title={speaking ? "Stop spoken reply" : "Read reply aloud"}>
              {speaking ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <button className="icon-btn" onClick={copy} aria-label="Copy response" title="Copy response">
              {copied ? <Check size={15} /> : <Copy size={15} />}
            </button>
            {canRegenerate && (
              <button className="icon-btn" onClick={onRegenerate} aria-label="Regenerate response" title="Regenerate response">
                <RefreshCw size={15} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
