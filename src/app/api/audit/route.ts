import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/security/errors";
import {
  countAllAuditLogsForAdmin,
  countUserRelevantAuditLogs,
  listAllAuditLogsForAdmin,
  listUserRelevantAuditLogs,
} from "@/repositories/audit.repository";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const { searchParams } = new URL(req.url);

    const rawPage = Number(searchParams.get("page") ?? 1);
    const rawPageSize = Number(searchParams.get("pageSize") ?? 15);

    const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
    const pageSize =
      Number.isInteger(rawPageSize) && rawPageSize >= 5 && rawPageSize <= 50
        ? rawPageSize
        : 15;
    const offset = (page - 1) * pageSize;

    const [logs, total] =
      user.role === "ADMIN"
        ? await Promise.all([
            listAllAuditLogsForAdmin(pageSize, offset),
            countAllAuditLogsForAdmin(),
          ])
        : await Promise.all([
            listUserRelevantAuditLogs(user.id, pageSize, offset),
            countUserRelevantAuditLogs(user.id),
          ]);

    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    return NextResponse.json(
      {
        logs,
        pagination: {
          page,
          pageSize,
          total,
          totalPages,
        },
      },
      { headers: { "Cache-Control": "no-store, private" } }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
