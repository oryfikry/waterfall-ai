import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@waterfall/db/client";
import * as schema from "@waterfall/db/schema";

const provider = process.env.DB_DIALECT === "sqlite" ? "sqlite" : "mysql";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider,
    schema,
  }),
  secret: process.env.BETTER_AUTH_SECRET ?? process.env.AUTH_SECRET,
  baseURL: process.env.PUBLIC_API_URL ?? "http://localhost:4000",
  trustedOrigins: [
    process.env.PUBLIC_APP_URL ?? "http://localhost:3000",
  ],
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: false,
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      enabled: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    },
    github: {
      clientId: process.env.GITHUB_CLIENT_ID ?? "",
      clientSecret: process.env.GITHUB_CLIENT_SECRET ?? "",
      enabled: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
    },
  },
  advanced: {
    database: {
      generateId: ({ model }) => {
        // Let the DB auto-increment the user id; generate UUIDs for auth tables.
        if (model === "user" || model === "users") return false;
        return randomUUID();
      },
    },
  },
});

export type Auth = typeof auth;
