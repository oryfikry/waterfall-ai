import { Elysia } from "elysia";
import { eq } from "drizzle-orm";
import { auth } from "../lib/auth";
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
    const session = await auth.api.getSession({ headers: request.headers });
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
