import { NextRequest } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { clearAuthCookies } from "@/lib/cookies";
import { connectDB } from "@/lib/mongoose";
import { AnalysisResult } from "@/models/AnalysisResult";
import { summarizeAnalysis, recommendNextAction } from "@/lib/ai-interpreter";

type CommentBody = {
  analysisId?: string;
};

export async function POST(request: NextRequest) {
  await connectDB();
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

  let body: CommentBody;
  try {
    body = (await request.json()) as CommentBody;
  } catch {
    return error("İstek gövdesi okunamadı.", 400);
  }

  if (!body.analysisId) {
    return error("analysisId alanı zorunludur.", 400);
  }

  const analysis = await AnalysisResult.findById(body.analysisId);
  if (!analysis) {
    return error("Analiz kaydı bulunamadı.", 404);
  }

  if (analysis.userId.toString() !== auth.user._id.toString()) {
    return error("Bu analize erişim yetkiniz yok.", 403);
  }

  if (analysis.aiSummary && analysis.aiNextActions?.length) {
    return success({
      summary: analysis.aiSummary,
      nextActions: analysis.aiNextActions,
    });
  }

  const summary = await summarizeAnalysis(analysis.metrics, {
    averagePrice: analysis.metrics.avgPrice,
    fsboRate: analysis.metrics.fsboRate,
    opportunityRate: analysis.metrics.opportunityRate,
  });

  const nextActions = await recommendNextAction(analysis.metrics);

  analysis.aiSummary = summary;
  analysis.aiNextActions = nextActions;
  analysis.aiGeneratedAt = new Date();
  analysis.aiUsed = Boolean(summary?.length);
  await analysis.save();

  return success({
    summary,
    nextActions,
  });
}

