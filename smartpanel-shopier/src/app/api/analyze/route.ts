import { NextRequest } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { clearAuthCookies } from "@/lib/cookies";
import {
  runListingAnalysis,
  AnalysisFilters,
} from "@/lib/analyzer";

export async function POST(request: NextRequest) {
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
    return error("Analiz modülü için aktif abonelik gereklidir.", 403);
  }

  let filters: AnalysisFilters = {};
  try {
    filters = (await request.json())?.filter ?? {};
  } catch {
    // boş body
  }

  if (
    (filters.min_price ?? 0) < 0 ||
    (filters.max_price ?? 0) < 0 ||
    ((filters.min_price ?? 0) > (filters.max_price ?? Number.MAX_SAFE_INTEGER))
  ) {
    return error("Geçersiz fiyat aralığı.", 400);
  }

  const analysis = await runListingAnalysis(auth.user._id, filters, {
    persist: true,
    saveContext: { userId: auth.user._id },
  });

  return success(analysis.metrics);
}


