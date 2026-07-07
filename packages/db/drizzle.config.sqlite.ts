import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/schema.ts",
  out: "./drizzle/sqlite",
  dialect: "sqlite",
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      process.env.DB_DIALECT === "sqlite"
        ? "file:./data/waterfall_dev.db"
        : "file:./data/waterfall.db",
  },
});
