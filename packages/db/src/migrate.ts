import { migrate } from "drizzle-orm/libsql/migrator";
import { db, sqlite } from "./client";

async function main() {
  console.log("Running SQLite migrations...");
  await migrate(db, { migrationsFolder: "./drizzle/sqlite" });
  console.log("Migrations complete.");
  await sqlite.close();
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
