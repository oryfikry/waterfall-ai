import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import * as schema from "./schema";

export type Dialect = "sqlite";
export const dialect: Dialect = "sqlite";

const connectionString =
  process.env.DATABASE_URL ?? "file:./data/waterfall_dev.db";
const url = connectionString.replace(/^sqlite:/, "file:");

export const sqlite = createClient({ url });
export const db = drizzle(sqlite, { schema });
export type DB = typeof db;

export const pool = undefined;
