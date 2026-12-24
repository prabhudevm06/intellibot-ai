import Link from "next/link";
import { BookOpen, Code2, FileText, History, Languages, Sigma, Zap } from "lucide-react";
import { Wordmark } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { HomeConversations } from "@/components/HomeConversations";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const features = [
	{ icon: Zap, title: "Streaming answers", text: "Replies appear word by word, and you can stop one mid-way." },
	{ icon: FileText, title: "Ask your PDFs", text: "Upload lecture notes or a paper and ask questions about the exact content." },
	{ icon: Code2, title: "Code that reads well", text: "Syntax-highlighted code blocks with one-click copy." },
	{ icon: History, title: "Searchable history", text: "Every conversation is saved, searchable and exportable to Markdown or JSON." },
	{ icon: Sigma, title: "Maths, step by step", text: "Worked solutions you can follow and check yourself." },
	{ icon: Languages, title: "Translate and summarize", text: "Switch languages or shrink a long passage into key points." },
];

export default async function Landing() {
	const user = await getSessionUser();
	const savedConversations = user
		? (
				await prisma.conversation.findMany({
					where: { userId: user.id },
					orderBy: { updatedAt: "desc" },
					take: 12,
					select: { id: true, title: true, updatedAt: true },
				})
			).map((c) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt.toISOString() }))
		: [];

	return (
		<div className="min-h-screen">
			<header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
				<Wordmark />
				<nav className="flex items-center gap-2">
					<ThemeToggle />
					{user ? (
						<Link href="/chat" className="btn-primary">Open chat</Link>
					) : (
						<>
							<Link href="/login" className="btn-ghost hidden sm:inline-flex">Log in</Link>
							<Link href="/register" className="btn-primary">Get started</Link>
						</>
					)}
				</nav>
			</header>

			<section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 lg:grid-cols-[1.05fr_0.95fr] lg:pt-20">
				<div>
					<p className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--panel)] px-3 py-1 text-xs text-[var(--muted)]">
						<BookOpen size={14} className="text-brand-500" /> Built for students who learn by asking
					</p>
					<h1 className="text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
						A study partner that <span className="bg-gradient-to-r from-brand-500 to-teal-400 bg-clip-text text-transparent">reads your notes</span> and answers back.
					</h1>
					<p className="mt-5 max-w-xl text-lg leading-relaxed text-[var(--muted)]">
						StudyBuddy AI is a Gemini-powered assistant for explanations, code, maths and documents. It remembers the whole conversation and keeps everything in your account.
					</p>
					<div className="mt-8 flex flex-wrap gap-3">
						{user ? (
							<Link href="/chat" className="btn-primary px-6 py-3 text-base">Open chat</Link>
						) : (
							<>
								<Link href="/register" className="btn-primary px-6 py-3 text-base">Start chatting free</Link>
								<Link href="/login" className="btn-ghost px-6 py-3 text-base">I already have an account</Link>
							</>
						)}
					</div>
				</div>

				{/* Static illustration of the chat screen */}
				<div aria-hidden className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4 shadow-2xl shadow-indigo-500/10">
					<div className="mb-4 flex items-center gap-1.5">
						<span className="h-2.5 w-2.5 rounded-full bg-red-400" /><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
						<span className="ml-3 rounded-md bg-black/5 px-2 py-0.5 text-xs text-[var(--muted)] dark:bg-white/10">unit-3-notes.pdf</span>
					</div>
					<div className="space-y-3 text-sm">
						<div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-4 py-2.5 text-white">What is the difference between a process and a thread?</div>
						<div className="w-fit max-w-[92%] rounded-2xl rounded-bl-md border border-[var(--line)] px-4 py-3 leading-relaxed">
							A process owns its own memory space, while threads inside a process share it. That is why creating a thread is cheaper, and why shared data needs locks.
							<div className="mt-3 overflow-hidden rounded-lg bg-[#0f1424] px-3 py-2 font-mono text-xs text-[#e6e9f5]">
								<span className="text-[#c4a1ff]">pthread_create</span>(&amp;t, NULL, worker, NULL);
							</div>
						</div>
					</div>
					<div className="mt-4 rounded-xl border border-[var(--line)] px-3.5 py-3 text-sm text-[var(--muted)]">Ask a follow-up question…</div>
				</div>
			</section>

			{user && <HomeConversations initialConversations={savedConversations} />}

			<section className="mx-auto max-w-6xl px-5 pb-24">
				<h2 className="text-2xl font-semibold tracking-tight">What you can do with it</h2>
				<div className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
					{features.map(({ icon: Icon, title, text }) => (
						<div key={title} className="flex gap-4">
							<span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-brand-500"><Icon size={20} /></span>
							<div>
								<h3 className="font-semibold">{title}</h3>
								<p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">{text}</p>
							</div>
						</div>
					))}
				</div>
			</section>

			<footer className="border-t border-[var(--line)] py-6 text-center text-sm text-[var(--muted)]">
				StudyBuddy AI · College engineering project · Powered by Google Gemini
			</footer>
		</div>
	);
}
