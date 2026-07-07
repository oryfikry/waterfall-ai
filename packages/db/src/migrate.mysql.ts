import { migrate } from "drizzle-orm/mysql2/migrator";
import { db, pool } from "./client";

async function main() {
  console.log("Running MySQL migrations...");
  await migrate(db, { migrationsFolder: "./drizzle/mysql" });
  console.log("Migrations complete.");
  await pool.end();
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
