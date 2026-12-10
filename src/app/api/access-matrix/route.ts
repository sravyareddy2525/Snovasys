import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/security/errors";
import { listOwnerAccessMatrix } from "@/repositories/permission.repository";

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const grants = await listOwnerAccessMatrix(user.id);

    return NextResponse.json(
      { grants },
      { headers: { "Cache-Control": "no-store, private" } }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
