import { NextRequest } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { clearAuthCookies } from "@/lib/cookies";
import { AnalysisResult } from "@/models/AnalysisResult";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if ("error" in auth) {
    if (auth.error === "trial_expired") {
      const response = error(
        "Deneme süreniz sona erdi. Abonelik satın alarak devam edebilirsiniz.",
        403
      );
      clearAuthCookies(response);
      return response;
    }

    return error("Yetkisiz erişim.", 401);
  }

  if (!auth.user.isPaid) {
    return error("Rapor modülü için aktif abonelik gereklidir.", 403);
  }

  const limit = Math.min(
    100,
    Math.max(1, Number(request.nextUrl.searchParams.get("limit") ?? 20))
  );

  const results = await AnalysisResult.find({ userId: auth.user._id })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  return success({
    reports: results.map((result) => ({
      id: result._id.toString(),
      filters: result.filters,
      metrics: result.metrics,
      suspiciousCount: result.suspiciousCount,
      createdAt: result.createdAt,
    })),
  });
}

