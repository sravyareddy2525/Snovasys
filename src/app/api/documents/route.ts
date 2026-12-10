import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { assertCsrfSafe } from "@/lib/security/csrf";
import { handleApiError, ValidationError } from "@/lib/security/errors";
import { listOwnedDocuments } from "@/repositories/document.repository";
import { uploadDocument } from "@/services/document.service";
import { uploadMetadataSchema } from "@/lib/validation/schemas";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") ?? undefined;
    const mimeType = searchParams.get("mimeType") ?? undefined;
    const sortParam = searchParams.get("sort");
    const sort =
      sortParam === "oldest" || sortParam === "name" || sortParam === "size"
        ? sortParam
        : "newest";

    const documents = await listOwnedDocuments(user.id, {
      search,
      mimeType,
      sort,
    });

    return NextResponse.json(
      { documents },
      { headers: { "Cache-Control": "no-store, private" } }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertCsrfSafe(req);
    const user = await requireAuthenticatedUser();
    const requestId = crypto.randomUUID();

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new ValidationError("A file is required");
    }

    const meta = uploadMetadataSchema.parse({
      displayName: formData.get("displayName")?.toString() || undefined,
      description: formData.get("description")?.toString() || undefined,
    });

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const document = await uploadDocument({
      actor: user,
      filename: file.name,
      claimedMimeType: file.type,
      buffer,
      displayName: meta.displayName,
      description: meta.description,
      requestId,
    });

    return NextResponse.json(
      {
        document: {
          id: document.id,
          owner_id: document.owner_id,
          original_filename: document.original_filename,
          display_name: document.display_name,
          description: document.description,
          mime_type: document.mime_type,
          size_bytes: document.size_bytes,
          checksum: document.checksum,
          created_at: document.created_at,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
