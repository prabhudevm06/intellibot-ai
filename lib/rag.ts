// Lightweight retrieval for document Q&A: split text into overlapping chunks and
// rank them against the question using BM25-style keyword scoring.

const STOP = new Set(
  "a an the and or but if then of to in on at for with by from is are was were be been being it this that these those as do does did what which who whom how why when where can could should would will shall may might i you he she we they me my your our their about into over under than so not no yes".split(" ")
);

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((t) => t.length > 1 && !STOP.has(t));
}

export function chunkText(text: string, size = 1200, overlap = 200): string[] {
  const clean = text.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (!clean) return [];
  const chunks: string[] = [];
  let start = 0;
  while (start < clean.length) {
    let end = Math.min(start + size, clean.length);
    if (end < clean.length) {
      const para = clean.lastIndexOf("\n", end);
      const sent = clean.lastIndexOf(". ", end);
      const cut = Math.max(para, sent);
      if (cut > start + size * 0.5) end = cut + 1;
    }
    const piece = clean.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= clean.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}

export interface ScoredChunk {
  fileName: string;
  idx: number;
  text: string;
  score: number;
}

export function rankChunks(
  question: string,
  chunks: { fileName: string; idx: number; text: string }[],
  topK = 5
): ScoredChunk[] {
  const q = Array.from(new Set(tokenize(question)));
  if (!chunks.length) return [];
  const docs = chunks.map((c) => tokenize(c.text));
  const N = docs.length;
  const avgLen = docs.reduce((s, d) => s + d.length, 0) / N || 1;
  const df = new Map<string, number>();
  for (const term of q) df.set(term, docs.filter((d) => d.includes(term)).length);
  const k1 = 1.5;
  const b = 0.75;
  const scored = chunks.map((c, i) => {
    const d = docs[i];
    const tf = new Map<string, number>();
    for (const t of d) tf.set(t, (tf.get(t) ?? 0) + 1);
    let score = 0;
    for (const term of q) {
      const f = tf.get(term) ?? 0;
      if (!f) continue;
      const n = df.get(term) ?? 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.length) / avgLen)));
    }
    return { ...c, score };
  });
  const ranked = scored.filter((s) => s.score > 0).sort((a, b2) => b2.score - a.score).slice(0, topK);
  // If the question has no keyword overlap (e.g. "summarize this"), fall back to the opening chunks.
  if (!ranked.length) return scored.slice(0, topK);
  return ranked.sort((a, b2) => a.idx - b2.idx);
}
