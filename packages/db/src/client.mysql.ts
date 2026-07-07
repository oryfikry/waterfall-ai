import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

export type Dialect = "mysql" | "sqlite";
export const dialect: Dialect = "mysql";

const connectionString =
  process.env.DATABASE_URL ??
  "mysql://waterfall:waterfall@localhost:3306/waterfall_ai";

export const pool = mysql.createPool({
  uri: connectionString,
  connectionLimit: 10,
  enableKeepAlive: true,
});

export const db = drizzle(pool, { schema, mode: "default" });
export type DB = typeof db;

export const sqlite = undefined;
