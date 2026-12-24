import { requireUser } from "@/lib/auth";
import { handleError, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return json({ user: await requireUser() });
  } catch (e) {
    return handleError(e);
  }
}
