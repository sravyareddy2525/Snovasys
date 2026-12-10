import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { assertCsrfSafe } from "@/lib/security/csrf";
import { handleApiError } from "@/lib/security/errors";
import { uuidSchema } from "@/lib/validation/schemas";
import {
  deleteAuthorizedDocument,
  getAuthorizedDocumentMetadata,
} from "@/services/document.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const documentId = uuidSchema.parse(id);

    const result = await getAuthorizedDocumentMetadata({
      actor: user,
      documentId,
      requestId: crypto.randomUUID(),
    });

    // Never expose internal storage_key, encryption_iv, or encryption_tag
    return NextResponse.json(
      {
        document: {
          id: result.document.id,
          owner_id: result.document.owner_id,
          original_filename: result.document.original_filename,
          display_name: result.document.display_name,
          description: result.document.description,
          mime_type: result.document.mime_type,
          size_bytes: result.document.size_bytes,
          checksum: result.document.checksum,
          created_at: result.document.created_at,
          updated_at: result.document.updated_at,
        },
        effectiveAccess: result.effectiveAccess,
      },
      { headers: { "Cache-Control": "no-store, private" } }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertCsrfSafe(req);
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const documentId = uuidSchema.parse(id);

    await deleteAuthorizedDocument({
      actor: user,
      documentId,
      requestId: crypto.randomUUID(),
    });

    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
