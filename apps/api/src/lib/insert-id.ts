import { dialect } from "@waterfall/db/client";

export function getInsertId(result: unknown): number {
  if (dialect === "sqlite") {
    const sqliteResult = result as { lastInsertRowid?: number | bigint };
    return Number(sqliteResult.lastInsertRowid ?? 0);
  }
  const mysqlResult = result as Array<{ insertId: string | number }>;
  return Number(mysqlResult[0]?.insertId ?? 0);
}
