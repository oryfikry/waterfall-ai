import { mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const repoRoot = resolve(__dirname, "..");

export default async function globalSetup() {
  const dataDir = resolve(repoRoot, "data");
  mkdirSync(dataDir, { recursive: true });
  const dbPath = resolve(dataDir, "e2e.db");
  try {
    rmSync(dbPath);
  } catch {
    // ignore if file does not exist
  }
}
