import { NextRequest } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { clearAuthCookies } from "@/lib/cookies";
import { Listing } from "@/models/Listing";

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

  if (!["pro", "office"].includes(auth.user.planType)) {
    return error("Analiz modülü yalnızca Pro ve Office planlarında aktiftir.", 403);
  }

  const [result] = await Listing.aggregate([
    { $match: { userId: auth.user._id } },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              avgPrice: { $avg: "$price" },
              total: { $sum: 1 },
              fsboCount: {
                $sum: {
                  $cond: [{ $eq: ["$fsbo", true] }, 1, 0],
                },
              },
            },
          },
        ],
        locations: [
          {
            $group: {
              _id: "$location",
              count: { $sum: 1 },
            },
          },
          { $sort: { count: -1 } },
          { $limit: 1 },
        ],
        monthly: [
          {
            $group: {
              _id: {
                year: { $year: "$createdAt" },
                month: { $month: "$createdAt" },
              },
              count: { $sum: 1 },
            },
          },
          { $sort: { "_id.year": 1, "_id.month": 1 } },
        ],
      },
    },
  ]);

  const summary = result?.summary?.[0] ?? {
    avgPrice: 0,
    total: 0,
    fsboCount: 0,
  };
  const topLocation = result?.locations?.[0]?._id ?? null;
  const monthlyRaw = (result?.monthly ?? []) as MonthlyAggregate[];
  const monthly = monthlyRaw.map((entry) => ({
    label: `${entry._id.year}-${String(entry._id.month).padStart(2, "0")}`,
    count: entry.count,
  }));

  const total = summary.total ?? 0;
  const fsboCount = summary.fsboCount ?? 0;
  const avgPrice = summary.avgPrice ?? 0;
  const fsboRate = total > 0 ? fsboCount / total : 0;

  return success({
    metrics: {
      totalListings: total,
      avgPrice,
      fsboCount,
      fsboRate,
      topLocation,
      monthlyCounts: monthly,
    },
  });
}

type MonthlyAggregate = {
  _id: { year: number; month: number };
  count: number;
};

