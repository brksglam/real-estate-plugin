import { NextRequest } from "next/server";

import { authenticateRequest } from "@/lib/auth-request";
import { error, success } from "@/lib/api";
import { clearAuthCookies } from "@/lib/cookies";
import { Payment } from "@/models/Payment";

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

  const payments = await Payment.find({ userId: auth.user._id })
    .sort({ date: -1 })
    .limit(100);

  return success({
    payments: payments.map((payment) => ({
      id: payment._id.toString(),
      transactionId: payment.transactionId,
      amount: payment.amount,
      status: payment.status,
      plan: payment.plan,
      date: payment.date.toISOString(),
    })),
  });
}

