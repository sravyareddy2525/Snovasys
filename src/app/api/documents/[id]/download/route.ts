import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/security/errors";
import { uuidSchema } from "@/lib/validation/schemas";
import { downloadAuthorizedDocument } from "@/services/document.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const documentId = uuidSchema.parse(id);

    const { document, plaintext } = await downloadAuthorizedDocument({
      actor: user,
      documentId,
      requestId: crypto.randomUUID(),
    });

    const encodedFilename = encodeURIComponent(document.original_filename);

    return new NextResponse(new Uint8Array(plaintext), {
      status: 200,
      headers: {
        "Content-Type": document.mime_type,
        "Content-Length": String(plaintext.length),
        "Content-Disposition": `attachment; filename="${document.original_filename.replace(/"/g, "")}"; filename*=UTF-8''${encodedFilename}`,
        "Cache-Control": "no-store, no-cache, must-revalidate, private",
        Pragma: "no-cache",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
