import { prisma } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";
import { handleError, json, readJson } from "@/lib/http";
import { registerSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const data = registerSchema.parse(await readJson(req));
    const exists = await prisma.user.findUnique({ where: { email: data.email } });
    if (exists) return json({ error: "An account with this email already exists." }, 409);
    const user = await prisma.user.create({
      data: { name: data.name, email: data.email, passwordHash: await hashPassword(data.password) },
      select: { id: true, name: true, email: true },
    });
    await createSession(user.id);
    return json({ user }, 201);
  } catch (e) {
    return handleError(e);
  }
}
