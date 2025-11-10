import { NextRequest } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { connectDB } from "@/lib/mongoose";
import { rateLimit } from "@/lib/rate-limit";
import { enqueueAnalyzeJob } from "@/queues/analyze-queue";
import { AnalysisResult } from "@/models/AnalysisResult";
import { resolveSource } from "@/lib/analyzer";
import type { Cookie } from "playwright";

const RATE_LIMIT_PER_MINUTE = Number(
  process.env.RATE_LIMIT_PER_MINUTE ?? "10"
);

type AnalyzeBody = {
  filterUrl?: string;
  filters?: Record<string, unknown>;
  cookies?: Array<{
    name: string;
    value: string;
    domain?: string;
    path?: string;
  }>;
};

export async function POST(request: NextRequest) {
  await connectDB();
  const auth = await authenticateRequest(request);
  if ("error" in auth) {
    if (auth.error === "trial_expired") {
      return error("Deneme süreniz sona erdi. Lütfen aboneliğinizi yenileyin.", 403);
    }
    return error("Yetkisiz erişim.", 401);
  }

  if (!auth.user.isPaid) {
    return error("Analiz özelliğini kullanmak için aktif abonelik gereklidir.", 403);
  }

  const limiterKey = `${auth.user._id}:${request.headers.get("x-forwarded-for") ?? request.ip ?? "unknown"}`;
  const limit = rateLimit(limiterKey, RATE_LIMIT_PER_MINUTE);
  if (!limit.success) {
    return error("Çok fazla istek gönderildi. Lütfen birkaç saniye sonra tekrar deneyin.", 429);
  }

  let payload: AnalyzeBody;
  try {
    payload = (await request.json()) as AnalyzeBody;
  } catch {
    return error("Geçersiz istek gövdesi.", 400);
  }

  if (!payload?.filterUrl) {
    return error("filterUrl alanı zorunludur.", 400);
  }

  try {
    const cookies: Cookie[] | undefined = Array.isArray(payload.cookies)
      ? payload.cookies.map((cookie) => ({
          name: cookie.name,
          value: cookie.value,
          domain: cookie.domain,
          path: cookie.path ?? "/",
        }))
      : undefined;

    const initialMetrics = {
      avgPrice: 0,
      avgPricePerSqm: 0,
      fsboRate: 0,
      fsboCount: 0,
      opportunityRate: 0,
      opportunityCount: 0,
      keywordFrequency: {} as Record<string, number>,
      trend: [] as Array<{ date: string; average: number }>,
      priceDistribution: [] as Array<{ bucket: string; count: number }>,
      regionalDensity: [] as Array<{ label: string; count: number }>,
      totalListings: 0,
    };

    const analysis = await AnalysisResult.create({
      userId: auth.user._id,
      filterUrl: payload.filterUrl,
      filters: payload.filters ?? {},
      metrics: initialMetrics,
      source: resolveSource(payload.filterUrl),
      suspiciousCount: 0,
      status: "queued",
      progress: 0,
      stage: "Kuyrukta",
    });

    await enqueueAnalyzeJob(
      {
        analysisId: analysis._id.toString(),
        userId: auth.user._id.toString(),
        filterUrl: payload.filterUrl,
        rawFilters: payload.filters ?? {},
        cookies,
      },
      {
        jobId: analysis._id.toString(),
      }
    );

    return success({
      analysisId: analysis._id.toString(),
      status: analysis.status,
      progress: analysis.progress,
      stage: analysis.stage,
      analysisPath: `/analyze/${analysis._id.toString()}`,
      filterUrl: analysis.filterUrl,
    });
  } catch (err) {
    console.error("[Analyze] hata:", err);
    return error(
      err instanceof Error ? err.message : "Analiz sırasında beklenmeyen bir hata oluştu.",
      500
    );
  }
}

