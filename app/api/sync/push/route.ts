import type { NextRequest } from "next/server";

import { getPrisma } from "@/lib/server/prisma";
import { applyPush } from "@/lib/server/sync";
import { pushRequest, type PushResponse } from "@/lib/sync/protocol";

// TODO(auth): only signed-in guru/admin may push. Do not expose this API publicly before login exists.
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body bukan JSON" }, { status: 400 });
  }

  const parsed = pushRequest.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Data tidak valid", issues: parsed.error.issues }, { status: 400 });
  }

  const results = await applyPush(getPrisma(), parsed.data);
  return Response.json({ results } satisfies PushResponse);
}
