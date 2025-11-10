import { NextRequest } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { connectDB } from "@/lib/mongoose";
import { AnalysisResult } from "@/models/AnalysisResult";

type RouteContext = {
  params: { id: string };
};

export async function GET(request: NextRequest, context: RouteContext) {
  await connectDB();
  const auth = await authenticateRequest(request);
  if ("error" in auth) {
    return error("Yetkisiz erişim.", 401);
  }

  const analysis = await AnalysisResult.findById(context.params.id).lean();
  if (!analysis) {
    return error("Analiz kaydı bulunamadı.", 404);
  }

  if (analysis.userId.toString() !== auth.user._id.toString()) {
    return error("Bu analize erişim yetkiniz yok.", 403);
  }

  return success({
    analysisId: analysis._id.toString(),
    status: analysis.status,
    progress: analysis.progress,
    stage: analysis.stage,
    startedAt: analysis.startedAt,
    completedAt: analysis.completedAt,
    filterUrl: analysis.filterUrl,
    ready: analysis.status === "completed",
    aiSummary: analysis.aiSummary,
    aiNextActions: analysis.aiNextActions,
    metrics: analysis.status === "completed" ? analysis.metrics : undefined,
    analysisPath: `/analyze/${analysis._id.toString()}`,
  });
}


