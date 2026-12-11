import type { NextRequest } from "next/server";

import { getPrisma } from "@/lib/server/prisma";
import { pullChanges } from "@/lib/server/sync";
import { MAX_PULL_LIMIT } from "@/lib/sync/protocol";

// TODO(auth): only signed-in users may pull. Do not expose this API publicly before login exists.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const cursor = Number(params.get("cursor") ?? "0");
  const limit = Math.min(Number(params.get("limit") ?? "200"), MAX_PULL_LIMIT);
  if (!Number.isSafeInteger(cursor) || cursor < 0 || !Number.isSafeInteger(limit) || limit < 1) {
    return Response.json({ error: "cursor/limit tidak valid" }, { status: 400 });
  }
  return Response.json(await pullChanges(getPrisma(), cursor, limit));
}
