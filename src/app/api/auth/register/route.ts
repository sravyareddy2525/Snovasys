import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { assertCsrfSafe } from "@/lib/security/csrf";
import { ConflictError, handleApiError } from "@/lib/security/errors";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { registerSchema } from "@/lib/validation/schemas";
import { hashPassword } from "@/lib/auth/password";
import { createUser, findUserByEmail } from "@/repositories/user.repository";

export async function POST(req: NextRequest) {
  try {
    assertCsrfSafe(req);

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    await checkRateLimit({
      key: `register:${ip}`,
      maxAttempts: 10,
      windowSeconds: 900,
    });

    const body = await req.json();
    const parsed = registerSchema.parse(body);

    const existing = await findUserByEmail(parsed.email);
    if (existing) {
      throw new ConflictError("An account with this email already exists");
    }

    const passwordHash = await hashPassword(parsed.password);
    // New registrations ALWAYS receive the USER role (never trust client role)
    const user = await createUser({
      name: parsed.name,
      email: parsed.email,
      passwordHash,
      role: "USER",
    });

    return NextResponse.json(
      {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          createdAt: user.created_at,
        },
        requestId: crypto.randomUUID(),
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
