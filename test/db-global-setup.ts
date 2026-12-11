import "dotenv/config";
import { execSync } from "node:child_process";

/** Brings the test database up to the current migrations before the DB tests run. */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return;
  execSync("npx prisma migrate deploy", { env: { ...process.env, DATABASE_URL: url }, stdio: "inherit" });
}
