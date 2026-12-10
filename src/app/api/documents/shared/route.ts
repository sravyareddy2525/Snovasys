import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/security/errors";
import { listSharedWithUserDocuments } from "@/repositories/document.repository";

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const documents = await listSharedWithUserDocuments(user.id);

    return NextResponse.json(
      { documents },
      { headers: { "Cache-Control": "no-store, private" } }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
