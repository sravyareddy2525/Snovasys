import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { recordAuditEvent } from "@/lib/security/audit";
import {
  ForbiddenError,
  handleApiError,
  NotFoundError,
} from "@/lib/security/errors";
import { uuidSchema } from "@/lib/validation/schemas";
import { canReadAuditHistory } from "@/policies/document.policy";
import { listDocumentAuditLogs } from "@/repositories/audit.repository";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const documentId = uuidSchema.parse(id);

    const decision = await canReadAuditHistory(user, documentId);
    if (!decision.allowed || !decision.document) {
      await recordAuditEvent({
        actorId: user.id,
        action: "ACCESS_DENIED",
        documentId: decision.document ? decision.document.id : null,
        outcome: "DENIED",
        metadata: { operation: "READ_AUDIT", reason: decision.reason },
        requestId: crypto.randomUUID(),
      }).catch(() => {});

      if (!decision.document) throw new NotFoundError("Document not found");
      throw new ForbiddenError("Only the document owner or administrator can read audit history");
    }

    const logs = await listDocumentAuditLogs(decision.document.id);
    return NextResponse.json(
      { logs },
      { headers: { "Cache-Control": "no-store, private" } }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
