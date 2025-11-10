import { NextRequest } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { clearAuthCookies } from "@/lib/cookies";
import { Payment } from "@/models/Payment";
import { Listing } from "@/models/Listing";
import { AnalysisResult } from "@/models/AnalysisResult";
import { User } from "@/models/User";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL?.toLowerCase();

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

  if (!ADMIN_EMAIL) {
    return error("ADMIN_EMAIL yapılandırması eksik.", 500);
  }

  if (auth.user.email.toLowerCase() !== ADMIN_EMAIL) {
    return error("Bu alana erişim yetkiniz yok.", 403);
  }

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const [
    totalUsers,
    activeSubscribers,
    monthlyRevenueResult,
    latestPayments,
    newUsers,
    todayPayments,
    sidepanelImports,
    topAnalyzers,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ isPaid: true }),
    Payment.aggregate([
      {
        $match: {
          status: "paid",
          date: { $gte: startOfMonth },
        },
      },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: "$amount" },
        },
      },
    ]),
    Payment.find().sort({ date: -1 }).limit(5),
    User.find().sort({ createdAt: -1 }).limit(5),
    Payment.find({
      status: "paid",
      date: {
        $gte: startOfDay,
      },
    })
      .sort({ date: -1 })
      .limit(10),
    Listing.countDocuments({ importedVia: "sidepanel" }),
    AnalysisResult.aggregate([
      {
        $group: {
          _id: "$userId",
          analysisCount: { $sum: 1 },
        },
      },
      { $sort: { analysisCount: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: "$user" },
      {
        $project: {
          _id: 0,
          userId: "$user._id",
          name: "$user.name",
          email: "$user.email",
          analysisCount: 1,
        },
      },
    ]),
  ]);

  const monthlyRevenue =
    monthlyRevenueResult?.[0]?.totalAmount ? monthlyRevenueResult[0].totalAmount : 0;

  return success({
    metrics: {
      totals: {
        totalUsers,
        activeSubscribers,
        monthlyRevenue,
        sidepanelImports,
      },
      topAnalyzers,
      latestPayments: latestPayments.map((payment) => ({
        id: payment._id.toString(),
        userId: payment.userId.toString(),
        transactionId: payment.transactionId,
        amount: payment.amount,
        status: payment.status,
        plan: payment.plan,
        date: payment.date.toISOString(),
      })),
      newUsers: newUsers.map((user) => ({
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        planType: user.planType,
        isPaid: user.isPaid,
        createdAt: user.createdAt.toISOString(),
      })),
      todayPayments: todayPayments.map((payment) => ({
        id: payment._id.toString(),
        userId: payment.userId.toString(),
        transactionId: payment.transactionId,
        amount: payment.amount,
        plan: payment.plan,
        date: payment.date.toISOString(),
      })),
    },
  });
}

