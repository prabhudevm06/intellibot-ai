import { Sparkles } from "lucide-react";

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-teal-400 text-white shadow-sm"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <Sparkles size={size * 0.55} />
    </span>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5 font-semibold tracking-tight">
      <Logo />
      <span className="text-lg">StudyBuddy <span className="text-brand-500">AI</span></span>
    </span>
  );
}
