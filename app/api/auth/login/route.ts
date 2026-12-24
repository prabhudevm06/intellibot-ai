import { prisma } from "@/lib/db";
import { createSession, verifyPassword } from "@/lib/auth";
import { handleError, json, readJson } from "@/lib/http";
import { loginSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const data = loginSchema.parse(await readJson(req));
    const user = await prisma.user.findUnique({ where: { email: data.email } });
    const ok = user ? await verifyPassword(data.password, user.passwordHash) : false;
    if (!user || !ok) return json({ error: "Incorrect email or password." }, 401);
    await createSession(user.id);
    return json({ user: { id: user.id, name: user.name, email: user.email } });
  } catch (e) {
    return handleError(e);
  }
}
