// Import the inner module directly: the package root runs a debug routine that
// looks for a test PDF file and crashes in some bundlers.
const pdfParse: (data: Buffer) => Promise<{ text: string; numpages: number }> = require("pdf-parse/lib/pdf-parse.js");

export const MAX_PDF_BYTES = 10 * 1024 * 1024;

export async function extractPdfText(buffer: Buffer) {
  if (buffer.subarray(0, 5).toString("latin1") !== "%PDF-") {
    throw new Error("The file is not a valid PDF.");
  }
  const result = await pdfParse(buffer);
  return { text: result.text ?? "", pages: result.numpages ?? 0 };
}
