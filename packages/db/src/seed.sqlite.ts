import { eq } from "drizzle-orm";
import { db, sqlite } from "./client";
import { appSettings, plans } from "./schema";

async function seed() {
  console.log("Seeding SQLite defaults...");

  const freePlan = await db.query.plans.findFirst({ where: eq(plans.code, "free") });
  if (!freePlan) {
    await db.insert(plans).values({
      code: "free",
      name: "Free",
      priceIdrMonthly: 0,
      priceIdrYearly: 0,
      limitsJson: {
        prd_weekly: 3,
        concurrent_runs: 1,
        token_max_days: 7,
        version_history: 5,
      },
    });
    console.log("Inserted Free plan");
  }

  const proPlan = await db.query.plans.findFirst({ where: eq(plans.code, "pro") });
  if (!proPlan) {
    await db.insert(plans).values({
      code: "pro",
      name: "Pro",
      priceIdrMonthly: 99000,
      priceIdrYearly: 990000,
      limitsJson: {
        prd_weekly: 100,
        concurrent_runs: 10,
        token_max_days: 30,
        version_history: null,
      },
    });
    console.log("Inserted Pro plan");
  }

  const settings = [
    { key: "free_prd_weekly_limit", value: 3 },
    { key: "default_stall_minutes", value: 30 },
    { key: "default_token_days", value: 7 },
    { key: "pro_prd_weekly_soft_cap", value: 100 },
  ];

  for (const { key, value } of settings) {
    const existing = await db.query.appSettings.findFirst({
      where: eq(appSettings.settingKey, key),
    });
    if (!existing) {
      await db.insert(appSettings).values({
        settingKey: key,
        valueJson: value,
      });
      console.log(`Inserted setting ${key}`);
    }
  }

  console.log("Seeding complete.");
  await sqlite.close();
}

seed().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
