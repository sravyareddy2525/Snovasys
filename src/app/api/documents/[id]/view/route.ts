import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { assertCsrfSafe } from "@/lib/security/csrf";
import { handleApiError } from "@/lib/security/errors";
import { uuidSchema } from "@/lib/validation/schemas";
import { initiateAuthorizedView } from "@/services/document.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertCsrfSafe(req);
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const documentId = uuidSchema.parse(id);

    const viewData = await initiateAuthorizedView({
      actor: user,
      documentId,
      requestId: crypto.randomUUID(),
    });

    return NextResponse.json(viewData, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, private",
        Pragma: "no-cache",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
