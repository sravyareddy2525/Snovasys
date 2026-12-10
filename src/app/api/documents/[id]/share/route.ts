import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { assertCsrfSafe } from "@/lib/security/csrf";
import { handleApiError } from "@/lib/security/errors";
import { shareDocumentSchema, uuidSchema } from "@/lib/validation/schemas";
import { shareDocumentWithUser } from "@/services/sharing.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertCsrfSafe(req);
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const documentId = uuidSchema.parse(id);

    const body = await req.json();
    const parsed = shareDocumentSchema.parse(body);

    const permission = await shareDocumentWithUser({
      actor: user,
      documentId,
      recipientEmail: parsed.email,
      permissionLevel: parsed.permissionLevel,
      requestId: crypto.randomUUID(),
    });

    return NextResponse.json({ permission }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
