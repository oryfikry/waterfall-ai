import { Elysia } from "elysia";
import { eq } from "drizzle-orm";
import { auth } from "../lib/auth";
import { UnauthorizedError } from "../lib/errors";
import { db } from "../lib/db";
import { users } from "@waterfall/db/schema";

export interface AuthUser {
  id: number;
  email: string;
  name: string | null;
  role: "user" | "admin";
  status: "active" | "suspended";
}

export const authMiddleware = new Elysia({ name: "auth-middleware" }).derive(
  { as: "scoped" },
  async ({ request }): Promise<{ user: AuthUser | null }> => {
    let session;
    try {
      session = await auth.api.getSession({ headers: request.headers });
    } catch {
      return { user: null };
    }
    if (!session?.user) return { user: null };

    const userId = Number(session.user.id);
    if (!Number.isFinite(userId)) return { user: null };

    const user = await db.query.users.findFirst({
      where: eq(users.id, userId),
      columns: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
      },
    });

    if (!user || user.status !== "active") return { user: null };

    return { user: user as AuthUser };
  },
);

export function requireUser(user: AuthUser | null): asserts user is AuthUser {
  if (!user) throw new UnauthorizedError();
}
