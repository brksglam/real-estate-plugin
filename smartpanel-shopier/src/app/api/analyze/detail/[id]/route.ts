import { NextRequest } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { connectDB } from "@/lib/mongoose";
import { AnalysisResult } from "@/models/AnalysisResult";
import { Listing } from "@/models/Listing";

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

  const listings = await Listing.find({ analysisId: analysis._id })
    .sort({ price: -1 })
    .limit(200)
    .lean();

  return success({
    analysis: {
      id: analysis._id.toString(),
      filterUrl: analysis.filterUrl,
      status: analysis.status,
      progress: analysis.progress,
      stage: analysis.stage,
      startedAt: analysis.startedAt,
      completedAt: analysis.completedAt,
      createdAt: analysis.createdAt,
      metrics: analysis.metrics,
      aiSummary: analysis.aiSummary,
      aiNextActions: analysis.aiNextActions,
      aiGeneratedAt: analysis.aiGeneratedAt,
      aiUsed: analysis.aiUsed,
      durationMs: analysis.durationMs,
      analysisPath: `/analyze/${analysis._id.toString()}`,
    },
    listings: listings.map((listing) => ({
      id: listing._id.toString(),
      title: listing.title,
      price: listing.price,
      area: listing.area,
      pricePerSqm: listing.pricePerSqm,
      location: listing.location,
      city: listing.city,
      district: listing.district,
      neighborhood: listing.neighborhood,
      fsbo: listing.fsbo,
      fsboConfidence: listing.fsboConfidence,
      opportunityScore: listing.opportunityScore,
      postedAt: listing.postedAt,
      sourceUrl: listing.sourceUrl,
    })),
  });
}


