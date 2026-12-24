"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle, ArrowLeft, ArrowUp, Check, Download, FileText, Languages, Loader2, LogOut, Menu, MessageSquarePlus, Mic, MicOff, Paperclip, Pencil,
  Search, Settings, Square, Trash2, Volume2, X, Eraser,
} from "lucide-react";
import { Wordmark, Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { MessageBubble, type ChatMessage } from "./MessageBubble";

interface ConvoItem { id: string; title: string; updatedAt: string }
interface DocItem { id: string; fileName: string; pageCount: number; charCount: number }
interface User { id: string; name: string; email: string }
interface SpeechResultLike { 0: { transcript: string } }
interface SpeechRecognitionEventLike { results: ArrayLike<SpeechResultLike> }
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
interface SpeechWindow extends Window {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
}

const SUGGESTIONS = [
  { category: "Science", text: "Explain photosynthesis with a simple diagram" },
  { category: "Exams", text: "Create a 7-day study plan for my exam" },
  { category: "Coding", text: "Explain recursion with a Python example" },
  { category: "Social studies", text: "Explain the main causes of climate change" },
];

const LANGUAGE_SUGGESTIONS = [
  "Arabic", "Bengali", "Chinese (Simplified)", "Chinese (Traditional)", "Dutch", "English", "French", "German",
  "Greek", "Gujarati", "Hebrew", "Hindi", "Indonesian", "Italian", "Japanese", "Kannada", "Korean", "Malay",
  "Marathi", "Persian", "Polish", "Portuguese", "Punjabi", "Russian", "Spanish", "Swahili", "Tamil", "Telugu",
  "Thai", "Turkish", "Ukrainian", "Urdu", "Vietnamese", "Filipino", "Hausa", "Yoruba", "Zulu",
];

const SPEECH_LOCALES: Record<string, string> = {
  Arabic: "ar-SA", Bengali: "bn-BD", "Chinese (Simplified)": "zh-CN", "Chinese (Traditional)": "zh-TW", Dutch: "nl-NL",
  English: "en-US", French: "fr-FR", German: "de-DE", Greek: "el-GR", Gujarati: "gu-IN", Hebrew: "he-IL", Hindi: "hi-IN",
  Indonesian: "id-ID", Italian: "it-IT", Japanese: "ja-JP", Kannada: "kn-IN", Korean: "ko-KR", Malay: "ms-MY", Marathi: "mr-IN",
  Persian: "fa-IR", Polish: "pl-PL", Portuguese: "pt-BR", Punjabi: "pa-IN", Russian: "ru-RU", Spanish: "es-ES", Swahili: "sw-KE",
  Tamil: "ta-IN", Telugu: "te-IN", Thai: "th-TH", Turkish: "tr-TR", Ukrainian: "uk-UA", Urdu: "ur-PK", Vietnamese: "vi-VN",
  Filipino: "fil-PH", Hausa: "ha-NG", Yoruba: "yo-NG", Zulu: "zu-ZA",
};

function speechLocale(language: string): string {
  return SPEECH_LOCALES[language.trim()] ?? (language.includes("-") ? language : navigator.language || "en-US");
}

function getThinkingTopic(text: string): string {
  const q = text.toLowerCase();
  if (/code|python|javascript|java|c\+\+|function|bug|program/.test(q)) return "coding";
  if (/math|solve|equation|algebra|calculate|geometry/.test(q)) return "mathematics";
  if (/science|biology|physics|chemistry|photosynthesis|climate|planet/.test(q)) return "science";
  if (/exam|study|test|question|prepare|syllabus/.test(q)) return "exam preparation";
  if (/history|social|politics|economics|geography|government/.test(q)) return "social studies";
  if (/pdf|document|chapter|page|paper/.test(q)) return "the document";
  return "your question";
}

async function api<T = unknown>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new Error("Cannot reach the server. Check that it is running and your connection is working.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error((data as { error?: string }).error || "Request failed.") as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export function ChatApp() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [convos, setConvos] = useState<ConvoItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [title, setTitle] = useState("New chat");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [targetLanguage, setTargetLanguage] = useState("");
  const [listening, setListening] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [simpleAnswers, setSimpleAnswers] = useState(true);
  const [sourceOnly, setSourceOnly] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceBaseRef = useRef("");
  const searchRef = useRef(search);
  searchRef.current = search;

  useEffect(() => {
    try {
      const saved = localStorage.getItem("learnora-chat-settings");
      if (saved) {
        const settings = JSON.parse(saved) as { simpleAnswers?: boolean; sourceOnly?: boolean };
        setSimpleAnswers(settings.simpleAnswers ?? true);
        setSourceOnly(settings.sourceOnly ?? false);
      }
    } catch {
      // Use the student-friendly defaults if saved settings are unavailable.
    }
    setSettingsLoaded(true);
  }, []);

  useEffect(() => {
    if (settingsLoaded) localStorage.setItem("learnora-chat-settings", JSON.stringify({ simpleAnswers, sourceOnly }));
  }, [settingsLoaded, simpleAnswers, sourceOnly]);

  const handleAuthError = useCallback(
    async (e: unknown) => {
      if ((e as { status?: number }).status === 401) {
        await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
        router.replace("/login");
        return true;
      }
      return false;
    },
    [router]
  );

  const loadConvos = useCallback(async () => {
    try {
      const q = searchRef.current.trim();
      const data = await api<{ conversations: ConvoItem[] }>(`/api/conversations${q ? `?q=${encodeURIComponent(q)}` : ""}`);
      setConvos(data.conversations);
    } catch (e) {
      if (!(await handleAuthError(e))) setError((e as Error).message);
    }
  }, [handleAuthError]);

  useEffect(() => {
    (async () => {
      try {
        const me = await api<{ user: User }>("/api/auth/me");
        setUser(me.user);
        await loadConvos();
        const selectedId = new URLSearchParams(window.location.search).get("c");
        if (selectedId) {
          const data = await api<{ conversation: { id: string; title: string; messages: ChatMessage[]; documents: DocItem[] } }>(
            `/api/conversations/${encodeURIComponent(selectedId)}`
          ).catch(() => null);
          if (data) {
            setActiveId(data.conversation.id);
            setTitle(data.conversation.title);
            setMessages(data.conversation.messages);
            setDocs(data.conversation.documents);
          }
        }
      } catch (e) {
        if (!(await handleAuthError(e))) setError((e as Error).message);
      }
    })();
  }, [handleAuthError, loadConvos]);

  useEffect(() => {
    const t = setTimeout(loadConvos, 250);
    return () => clearTimeout(t);
  }, [search, loadConvos]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, streaming]);

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  }, [input]);

  async function openConversation(id: string) {
    setError("");
    setSidebarOpen(false);
    try {
      const data = await api<{ conversation: { id: string; title: string; messages: ChatMessage[]; documents: DocItem[] } }>(`/api/conversations/${id}`);
      setActiveId(id);
      setTitle(data.conversation.title);
      setMessages(data.conversation.messages);
      setDocs(data.conversation.documents);
    } catch (e) {
      if (!(await handleAuthError(e))) setError((e as Error).message);
    }
  }

  function newChat() {
    abortRef.current?.abort();
    setActiveId(null);
    setTitle("New chat");
    setMessages([]);
    setDocs([]);
    setError("");
    setSidebarOpen(false);
    textRef.current?.focus();
  }

  async function ensureConversation(): Promise<string> {
    if (activeId) return activeId;
    const data = await api<{ conversation: ConvoItem }>("/api/conversations", { method: "POST" });
    setActiveId(data.conversation.id);
    return data.conversation.id;
  }

  async function run(conversationId: string, payload: { message?: string; regenerate?: boolean; language?: string; translateOnly?: boolean }) {
    setStreaming(true);
    setError("");
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setMessages((m) => [...m, { id: "pending-ai", role: "assistant", content: "" }]);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, simpleAnswers, sourceOnly, ...payload }),
        signal: ctrl.signal,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const err = new Error(data.error || "The request failed.") as Error & { status?: number };
        err.status = res.status;
        throw err;
      }
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages((m) => m.map((x) => (x.id === "pending-ai" ? { ...x, content: acc } : x)));
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        setMessages((m) => m.filter((x) => x.id !== "pending-ai"));
        if (!(await handleAuthError(e))) {
          setError(e instanceof TypeError ? "The connection was lost. Please try again." : (e as Error).message);
        }
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
      // sync with the saved copy so every message has its real id
      try {
        const data = await api<{ conversation: { title: string; messages: ChatMessage[]; documents: DocItem[] } }>(`/api/conversations/${conversationId}`);
        setMessages(data.conversation.messages);
        setTitle(data.conversation.title);
      } catch {
        /* keep what is on screen */
      }
      loadConvos();
    }
  }

  async function send(text?: string, translateOnly = false) {
    const content = (text ?? input).trim();
    if (!content || streaming) return;
    if (translateOnly && !targetLanguage.trim()) {
      setError("Choose or type a target language before translating.");
      return;
    }
    recognitionRef.current?.stop();
    setListening(false);
    setInput("");
    try {
      const id = await ensureConversation();
      setMessages((m) => [...m, { id: "pending-user", role: "user", content }]);
      await run(id, { message: content, language: targetLanguage.trim() || undefined, translateOnly });
    } catch (e) {
      if (!(await handleAuthError(e))) setError((e as Error).message);
    }
  }

  async function regenerate() {
    if (!activeId || streaming) return;
    setMessages((m) => (m[m.length - 1]?.role === "assistant" ? m.slice(0, -1) : m));
    await run(activeId, { regenerate: true, language: targetLanguage.trim() || undefined });
  }

  function stop() {
    abortRef.current?.abort();
  }

  async function upload(file: File) {
    setError("");
    setUploading(true);
    try {
      const id = await ensureConversation();
      const form = new FormData();
      form.append("file", file);
      const data = await api<{ document: DocItem }>(`/api/conversations/${id}/documents`, { method: "POST", body: form });
      setDocs((d) => [...d, data.document]);
      loadConvos();
    } catch (e) {
      if (!(await handleAuthError(e))) setError((e as Error).message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function removeDoc(id: string) {
    try {
      await api(`/api/documents/${id}`, { method: "DELETE" });
      setDocs((d) => d.filter((x) => x.id !== id));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function clearChat() {
    if (!activeId || !messages.length) return;
    if (!confirm("Clear all messages in this chat? Attached PDFs are kept.")) return;
    try {
      await api(`/api/conversations/${activeId}/messages`, { method: "DELETE" });
      setMessages([]);
      setTitle("New chat");
      loadConvos();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function deleteConvo(id: string) {
    if (!confirm("Delete this conversation permanently?")) return;
    try {
      await api(`/api/conversations/${id}`, { method: "DELETE" });
      if (id === activeId) newChat();
      loadConvos();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function saveRename(id: string) {
    const t = renameValue.trim();
    setRenamingId(null);
    if (!t) return;
    try {
      await api(`/api/conversations/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: t }) });
      if (id === activeId) setTitle(t);
      loadConvos();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
    router.refresh();
  }

  function goBack() {
    router.push("/");
  }

  function toggleVoiceInput() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const speechWindow = window as SpeechWindow;
    const SpeechRecognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Voice typing is not supported by this browser. Try the latest Chrome or Edge, or type your message.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = speechLocale(targetLanguage);
    recognition.continuous = true;
    recognition.interimResults = true;
    voiceBaseRef.current = input.trim();
    recognition.onresult = (event) => {
      const transcript = Array.from({ length: event.results.length }, (_, i) => event.results[i][0].transcript).join(" ").trim();
      setInput([voiceBaseRef.current, transcript].filter(Boolean).join(" "));
    };
    recognition.onerror = (event) => {
      if (event.error !== "no-speech" && event.error !== "aborted") setError("Could not capture your voice. Check microphone permission and try again.");
    };
    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setError("");
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setError("Could not start voice typing. Check microphone permission and try again.");
    }
  }

  function speakReply(text: string, messageId: string) {
    if (!("speechSynthesis" in window)) {
      setError("Spoken replies are not supported by this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    if (speakingMessageId === messageId) {
      setSpeakingMessageId(null);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = speechLocale(targetLanguage);
    utterance.onend = () => setSpeakingMessageId(null);
    utterance.onerror = () => setSpeakingMessageId(null);
    setSpeakingMessageId(messageId);
    window.speechSynthesis.speak(utterance);
  }

  const lastAssistantIndex = messages.map((m) => m.role).lastIndexOf("assistant");
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const thinkingTopic = lastUser ? getThinkingTopic(lastUser.content) : "your question";

  return (
    <div className="flex h-[100dvh] overflow-hidden">
      {sidebarOpen && <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[85vw] max-w-72 flex-col border-r border-[var(--line)] bg-[var(--panel)] transition-transform lg:static lg:w-72 lg:max-w-none lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between px-4 pb-3 pt-4">
          <Wordmark />
          <button className="icon-btn lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar"><X size={18} /></button>
        </div>
        <div className="px-3">
          <button className="btn-primary w-full" onClick={newChat}><MessageSquarePlus size={17} /> New chat</button>
          <div className="relative mt-3">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input className="input pl-9" placeholder="Search conversations" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search conversations" />
          </div>
        </div>
        <nav className="mt-3 flex-1 overflow-y-auto px-2 pb-2" aria-label="Conversation history">
          {convos.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-[var(--muted)]">{search ? "No conversations match your search." : "Your conversations will appear here."}</p>
          )}
          {convos.map((c) => (
            <div key={c.id} className={`group flex items-center gap-1 rounded-xl px-2 py-1 ${c.id === activeId ? "bg-brand-500/10" : "hover:bg-black/5 dark:hover:bg-white/5"}`}>
              {renamingId === c.id ? (
                <>
                  <input
                    autoFocus
                    className="input !py-1.5"
                    value={renameValue}
                    maxLength={80}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") saveRename(c.id); if (e.key === "Escape") setRenamingId(null); }}
                  />
                  <button className="icon-btn" onClick={() => saveRename(c.id)} aria-label="Save title"><Check size={15} /></button>
                </>
              ) : (
                <>
                  <button onClick={() => openConversation(c.id)} className="min-w-0 flex-1 truncate py-1.5 text-left text-sm" title={c.title}>{c.title}</button>
                  <button className="icon-btn opacity-0 group-hover:opacity-100 focus:opacity-100 max-lg:opacity-100" onClick={() => { setRenamingId(c.id); setRenameValue(c.title); }} aria-label="Rename conversation"><Pencil size={14} /></button>
                  <button className="icon-btn opacity-0 group-hover:opacity-100 focus:opacity-100 max-lg:opacity-100" onClick={() => deleteConvo(c.id)} aria-label="Delete conversation"><Trash2 size={14} /></button>
                </>
              )}
            </div>
          ))}
        </nav>
        <div className="flex items-center gap-2 border-t border-[var(--line)] p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-600 text-sm font-semibold text-white">{user?.name?.[0]?.toUpperCase() ?? "?"}</div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium">{user?.name ?? "…"}</div>
            <div className="truncate text-xs text-[var(--muted)]">{user?.email}</div>
          </div>
          <ThemeToggle />
          <button className="icon-btn" onClick={logout} aria-label="Log out" title="Log out"><LogOut size={17} /></button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 border-b border-[var(--line)] bg-[var(--panel)]/80 px-3 py-2.5 backdrop-blur">
          <button className="icon-btn lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open sidebar"><Menu size={19} /></button>
          <button className="btn-ghost !gap-1.5 !px-2.5 !py-2" onClick={goBack} aria-label="Go back" title="Go back"><ArrowLeft size={16} /><span className="text-xs">Back</span></button>
          <h1 className="min-w-0 flex-1 truncate px-1 text-sm font-medium">{title}</h1>
          <button className={`icon-btn ${settingsOpen ? "bg-black/5 text-[var(--ink)] dark:bg-white/10" : ""}`} onClick={() => setSettingsOpen(true)} aria-label="Chat settings" aria-haspopup="dialog" aria-expanded={settingsOpen} title="Chat settings"><Settings size={17} /></button>
          {activeId && messages.length > 0 && (
            <>
              <div className="relative">
                <button className="icon-btn" onClick={() => setExportOpen((o) => !o)} aria-label="Export conversation" title="Export conversation"><Download size={17} /></button>
                {exportOpen && (
                  <div className="absolute right-0 z-20 mt-1 w-44 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--panel)] text-sm shadow-lg" onMouseLeave={() => setExportOpen(false)}>
                    <a className="block px-3.5 py-2.5 hover:bg-black/5 dark:hover:bg-white/5" href={`/api/conversations/${activeId}/export?format=md`} onClick={() => setExportOpen(false)}>Markdown (.md)</a>
                    <a className="block px-3.5 py-2.5 hover:bg-black/5 dark:hover:bg-white/5" href={`/api/conversations/${activeId}/export?format=json`} onClick={() => setExportOpen(false)}>JSON (.json)</a>
                  </div>
                )}
              </div>
              <button className="icon-btn" onClick={clearChat} aria-label="Clear chat" title="Clear chat"><Eraser size={17} /></button>
            </>
          )}
        </header>

        {settingsOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <button className="absolute inset-0 bg-black/45 backdrop-blur-[2px]" onClick={() => setSettingsOpen(false)} aria-label="Close settings" />
            <section role="dialog" aria-modal="true" aria-labelledby="chat-settings-title" className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5 shadow-2xl sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400"><Settings size={20} /></div>
                  <h2 id="chat-settings-title" className="text-lg font-semibold">Student settings</h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">Choose how StudyBuddy AI helps with your questions. Settings are saved on this device.</p>
                </div>
                <button className="icon-btn shrink-0" onClick={() => setSettingsOpen(false)} aria-label="Close settings"><X size={18} /></button>
              </div>
              <div className="mt-5 space-y-3">
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--line)] p-3.5 transition hover:border-brand-500/50">
                  <input className="mt-1 accent-indigo-600" type="checkbox" checked={simpleAnswers} onChange={(e) => setSimpleAnswers(e.target.checked)} />
                  <span><span className="block text-sm font-medium">Explain simply</span><span className="mt-0.5 block text-xs leading-relaxed text-[var(--muted)]">Use clear, student-friendly words and break difficult ideas into short steps.</span></span>
                </label>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--line)] p-3.5 transition hover:border-brand-500/50">
                  <input className="mt-1 accent-indigo-600" type="checkbox" checked={sourceOnly} onChange={(e) => setSourceOnly(e.target.checked)} />
                  <span><span className="block text-sm font-medium">Use uploaded sources only</span><span className="mt-0.5 block text-xs leading-relaxed text-[var(--muted)]">Answer only from attached PDFs. If there is no PDF or it does not contain the answer, StudyBuddy AI will tell you.</span></span>
                </label>
              </div>
              <div className="mt-5 flex justify-end">
                <button className="btn-primary" onClick={() => setSettingsOpen(false)}>Done</button>
              </div>
            </section>
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center pt-10 text-center animate-fadeUp">
                <Logo size={52} />
                <h2 className="mt-5 text-2xl font-semibold tracking-tight">Hi{user ? `, ${user.name.split(" ")[0]}` : ""}. What are we working on?</h2>
                <p className="mt-2 max-w-md text-sm text-[var(--muted)]">Ask a question, paste some code, or attach a PDF with the paperclip and ask about it.</p>
                <div className="mt-8 grid w-full gap-2.5 sm:grid-cols-2">
                  {SUGGESTIONS.map((s) => (
                    <button key={s.text} onClick={() => send(s.text)} className="group rounded-xl border border-[var(--line)] bg-[var(--panel)] px-4 py-3 text-left text-sm transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md">
                      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-brand-500">{s.category}</span>
                      <span className="block leading-snug">{s.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, i) => (
                <MessageBubble
                  key={m.id}
                  message={m}
                  userName={user?.name ?? "You"}
                  streaming={streaming && m.id === "pending-ai"}
                  canRegenerate={!streaming && i === lastAssistantIndex}
                  onRegenerate={regenerate}
                  onSpeak={() => speakReply(m.content, m.id)}
                  speaking={speakingMessageId === m.id}
                  topic={thinkingTopic}
                />
              ))
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {/* Composer */}
        <div className="border-t border-[var(--line)] bg-[var(--bg)] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-4 sm:pb-4 sm:pt-3">
          <div className="mx-auto max-w-3xl">
            {error && (
              <div role="alert" className="mb-3 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-600 dark:text-red-400">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span className="flex-1">{error}</span>
                <button onClick={() => setError("")} aria-label="Dismiss error"><X size={15} /></button>
              </div>
            )}
            {(docs.length > 0 || uploading) && (
              <div className="mb-2 flex flex-wrap gap-2">
                {docs.map((d) => (
                  <span key={d.id} className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--panel)] py-1 pl-2.5 pr-1 text-xs">
                    <FileText size={13} className="shrink-0 text-brand-500" />
                    <span className="truncate" title={d.fileName}>{d.fileName}</span>
                    <span className="shrink-0 text-[var(--muted)]">· {d.pageCount} pg</span>
                    <button className="icon-btn !h-5 !w-5" onClick={() => removeDoc(d.id)} aria-label={`Remove ${d.fileName}`}><X size={12} /></button>
                  </span>
                ))}
                {uploading && <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]"><Loader2 size={13} className="animate-spin" /> Reading PDF…</span>}
              </div>
            )}
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="target-language" className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]"><Languages size={15} /> Reply / translate language</label>
              <div className="flex min-w-0 flex-1 justify-end gap-2 sm:flex-none">
                <input
                  id="target-language"
                  className="input !w-44 !py-2"
                  list="language-options"
                  value={targetLanguage}
                  onChange={(e) => setTargetLanguage(e.target.value)}
                  placeholder="Any language"
                  aria-label="Target language; choose a suggestion or type any language"
                />
                <datalist id="language-options">
                  {LANGUAGE_SUGGESTIONS.map((language) => <option key={language} value={language} />)}
                </datalist>
                <button className="btn-ghost !gap-1.5 !px-3 !py-2" onClick={() => send(input, true)} disabled={!input.trim() || streaming} title="Translate your message into the selected language">
                  <Languages size={15} /><span className="text-xs">Translate</span>
                </button>
              </div>
            </div>
            <div className="flex items-end gap-2 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-2 shadow-sm focus-within:border-brand-500">
              <input ref={fileRef} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              <button className={`icon-btn !h-10 !w-10 ${listening ? "bg-red-500/10 text-red-600 dark:text-red-400" : ""}`} onClick={toggleVoiceInput} disabled={uploading || streaming} aria-label={listening ? "Stop voice typing" : "Start voice typing"} title={listening ? "Stop voice typing" : "Speak to type"}>{listening ? <MicOff size={19} /> : <Mic size={19} />}</button>
              <button className="icon-btn !h-10 !w-10" onClick={() => fileRef.current?.click()} disabled={uploading || streaming} aria-label="Attach a PDF" title="Attach a PDF"><Paperclip size={19} /></button>
              <textarea
                ref={textRef}
                rows={1}
                value={input}
                maxLength={8000}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
                placeholder={docs.length ? "Ask about your document…" : "Message StudyBuddy AI…"}
                aria-label="Message"
                className="max-h-[200px] min-h-[40px] flex-1 resize-none bg-transparent px-1 py-2.5 text-[0.95rem] focus:outline-none placeholder:text-[var(--muted)]"
              />
              {streaming ? (
                <button className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500 text-white hover:bg-red-600" onClick={stop} aria-label="Stop generating" title="Stop generating"><Square size={15} fill="currentColor" /></button>
              ) : (
                <button className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-700 disabled:opacity-40" onClick={() => send()} disabled={!input.trim()} aria-label="Send message" title="Send"><ArrowUp size={19} /></button>
              )}
            </div>
            <p className="mt-2 text-center text-xs text-[var(--muted)]">StudyBuddy AI can make mistakes. Check important information.</p>
          </div>
        </div>
      </main>
    </div>
  );
}
