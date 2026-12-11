import { v7 as uuidv7 } from "uuid";

import type { MurobbiDB } from "@/lib/db";

export const newId = (): string => uuidv7();

/** Stable ID for this device, kept in the device DB. */
export async function getClientId(db: MurobbiDB): Promise<string> {
  const row = await db.meta.get("clientId");
  if (row) return row.value;
  const value = newId();
  await db.meta.put({ key: "clientId", value });
  return value;
}
