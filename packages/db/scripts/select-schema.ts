import { copyFileSync } from "node:fs";
import { resolve } from "node:path";

const dialect = process.argv[2] ?? process.env.DB_DIALECT ?? "mysql";
if (dialect !== "mysql" && dialect !== "sqlite") {
  console.error(`Unknown dialect: ${dialect}. Use 'mysql' or 'sqlite'.`);
  process.exit(1);
}

const srcDir = resolve(import.meta.dir, "..", "src");

copyFileSync(
  resolve(srcDir, "schema", `${dialect}.ts`),
  resolve(srcDir, "schema.ts"),
);
copyFileSync(
  resolve(srcDir, `client.${dialect}.ts`),
  resolve(srcDir, "client.ts"),
);
copyFileSync(
  resolve(srcDir, `migrate.${dialect}.ts`),
  resolve(srcDir, "migrate.ts"),
);
copyFileSync(
  resolve(srcDir, `seed.${dialect}.ts`),
  resolve(srcDir, "seed.ts"),
);
console.log(`Selected ${dialect} -> schema.ts, client.ts, migrate.ts, seed.ts`);
