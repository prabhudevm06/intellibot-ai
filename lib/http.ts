import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { HttpError } from "./auth";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function handleError(err: unknown) {
  if (err instanceof HttpError) return json({ error: err.message }, err.status);
  if (err instanceof ZodError) {
    return json({ error: err.issues[0]?.message ?? "Invalid input." }, 400);
  }
  console.error("[api error]", err);
  const msg = err instanceof Error && err.message.startsWith("AUTH_SECRET") ? err.message : "Something went wrong on the server. Please try again.";
  return json({ error: msg }, 500);
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "Request body must be valid JSON.");
  }
}
