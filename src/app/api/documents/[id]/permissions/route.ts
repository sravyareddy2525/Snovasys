import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/security/errors";
import { uuidSchema } from "@/lib/validation/schemas";
import { listAuthorizedPermissions } from "@/services/sharing.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const documentId = uuidSchema.parse(id);

    const permissions = await listAuthorizedPermissions({
      actor: user,
      documentId,
      requestId: crypto.randomUUID(),
    });

    return NextResponse.json(
      { permissions },
      { headers: { "Cache-Control": "no-store, private" } }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
