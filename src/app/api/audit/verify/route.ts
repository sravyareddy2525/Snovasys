import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { assertCsrfSafe } from "@/lib/security/csrf";
import { verifyAuditIntegrity } from "@/lib/security/audit";
import { handleApiError } from "@/lib/security/errors";

export async function POST(req: NextRequest) {
  try {
    assertCsrfSafe(req);
    await requireAuthenticatedUser();

    const verification = await verifyAuditIntegrity();
    return NextResponse.json(
      { verification },
      { headers: { "Cache-Control": "no-store, private" } }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
