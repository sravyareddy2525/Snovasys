import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError, ValidationError } from "@/lib/security/errors";
import { uuidSchema } from "@/lib/validation/schemas";
import { getAuthorizedPreviewPage } from "@/services/document.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string; page: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id, page } = await context.params;
    const documentId = uuidSchema.parse(id);
    const pageNum = Number(page);

    if (!Number.isInteger(pageNum) || pageNum < 1 || pageNum > 1000) {
      throw new ValidationError("Invalid page number");
    }

    const preview = await getAuthorizedPreviewPage({
      actor: user,
      documentId,
      page: pageNum,
      requestId: crypto.randomUUID(),
    });

    const noCacheHeaders = {
      "Cache-Control": "no-store, no-cache, must-revalidate, private",
      Pragma: "no-cache",
      Expires: "0",
      "X-Content-Type-Options": "nosniff",
    };

    if (preview.kind === "text") {
      return NextResponse.json(preview, { headers: noCacheHeaders });
    }

    return new NextResponse(new Uint8Array(preview.buffer), {
      status: 200,
      headers: {
        ...noCacheHeaders,
        "Content-Type": preview.contentType,
        "Content-Disposition": "inline",
        "X-Total-Pages": String(preview.totalPages),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
