"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { Wordmark } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isLogin = mode === "login";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isLogin ? { email, password } : { name, email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
      router.replace("/chat");
      router.refresh();
    } catch (err) {
      setError(err instanceof TypeError ? "Cannot reach the server. Is it running?" : (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-learning-bg relative flex min-h-[100dvh] items-center justify-center overflow-hidden px-4 py-6 sm:py-10">
      <div className="auth-book auth-book-one" aria-hidden><span /><span /></div>
      <div className="auth-book auth-book-two" aria-hidden><span /><span /></div>
      <div className="auth-book auth-book-three" aria-hidden><span /><span /></div>
      <div className="auth-book auth-book-four" aria-hidden><span /><span /></div>

      <div className="absolute right-4 top-4 z-10"><ThemeToggle /></div>
      <div className="relative z-10 w-full max-w-md">
        <Link href="/" className="mb-8 flex justify-center"><Wordmark /></Link>
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5 shadow-xl shadow-indigo-500/5 sm:p-7">
          <h1 className="text-xl font-semibold">{isLogin ? "Welcome back" : "Create your account"}</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {isLogin ? "Log in to continue your conversations." : "Your chats and uploaded PDFs are saved to your account."}
          </p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            {!isLogin && (
              <label className="block text-sm font-medium">
                Name
                <input className="input mt-1.5 font-normal" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required minLength={2} maxLength={60} />
              </label>
            )}
            <label className="block text-sm font-medium">
              Email
              <input className="input mt-1.5 font-normal" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </label>
            <label className="block text-sm font-medium">
              Password
              <div className="relative mt-1.5">
                <input
                  className="input !pr-12 font-normal"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  required
                  minLength={isLogin ? 1 : 8}
                />
                <button
                  type="button"
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--muted)] transition hover:bg-black/5 hover:text-[var(--ink)] dark:hover:bg-white/10"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {!isLogin && <span className="mt-1 block text-xs font-normal text-[var(--muted)]">At least 8 characters.</span>}
            </label>
            {error && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-600 dark:text-red-400">
                <AlertCircle size={16} className="mt-0.5 shrink-0" /> {error}
              </div>
            )}
            <button className="btn-primary w-full" disabled={busy}>
              {busy && <Loader2 size={16} className="animate-spin" />}
              {isLogin ? "Log in" : "Create account"}
            </button>
          </form>
        </div>
        <p className="mt-5 text-center text-sm text-[var(--muted)]">
          {isLogin ? "New here?" : "Already registered?"}{" "}
          <Link className="font-medium text-brand-500 hover:underline" href={isLogin ? "/register" : "/login"}>
            {isLogin ? "Create an account" : "Log in"}
          </Link>
        </p>
      </div>
    </main>
  );
}
