import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { assertCsrfSafe } from "@/lib/security/csrf";
import { handleApiError } from "@/lib/security/errors";
import { updatePermissionSchema, uuidSchema } from "@/lib/validation/schemas";
import {
  changeCollaboratorPermission,
  revokeCollaboratorAccess,
} from "@/services/sharing.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; permissionId: string }> }
) {
  try {
    assertCsrfSafe(req);
    const user = await requireAuthenticatedUser();
    const { id, permissionId: rawPermissionId } = await context.params;
    const documentId = uuidSchema.parse(id);
    const permissionId = uuidSchema.parse(rawPermissionId);

    const body = await req.json();
    const parsed = updatePermissionSchema.parse(body);

    const permission = await changeCollaboratorPermission({
      actor: user,
      documentId,
      permissionId,
      permissionLevel: parsed.permissionLevel,
      requestId: crypto.randomUUID(),
    });

    return NextResponse.json({ permission });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string; permissionId: string }> }
) {
  try {
    assertCsrfSafe(req);
    const user = await requireAuthenticatedUser();
    const { id, permissionId: rawPermissionId } = await context.params;
    const documentId = uuidSchema.parse(id);
    const permissionId = uuidSchema.parse(rawPermissionId);

    const permission = await revokeCollaboratorAccess({
      actor: user,
      documentId,
      permissionId,
      requestId: crypto.randomUUID(),
    });

    return NextResponse.json({ revoked: true, permission });
  } catch (err) {
    return handleApiError(err);
  }
}
