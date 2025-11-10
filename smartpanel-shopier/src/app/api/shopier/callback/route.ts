import { NextRequest } from "next/server";

import { connectDB } from "@/lib/mongoose";
import { error, success } from "@/lib/api";
import { User } from "@/models/User";
import { Payment } from "@/models/Payment";

export async function POST(request: NextRequest) {
  try {
    const { userId, transactionId, amount, status } = await request.json();

    if (!userId || !transactionId || amount === undefined) {
      return error("Eksik Shopier verisi alındı.", 400);
    }

    await connectDB();

    const user = await User.findById(userId);
    if (!user) {
      return error("Kullanıcı bulunamadı.", 404);
    }

    const existingPayment = await Payment.findOne({ transactionId });
    if (existingPayment) {
      return success({
        message: "Ödeme daha önce işlenmiş.",
      });
    }

    const numericAmount = Number(amount);
    const planType = resolvePlanType(numericAmount) ?? user.planType ?? "basic";

    await Payment.create({
      userId: user._id,
      transactionId,
      amount: numericAmount,
      status: status ?? "paid",
      date: new Date(),
      plan: planType,
    });

    user.isPaid = true;
    user.trialEndsAt = null;
    user.planType = planType;
    await user.save();

    return success({
      message: "Ödeme başarıyla işlendi.",
      userId: user._id.toString(),
    });
  } catch (err) {
    console.error("shopier callback error", err);
    return error("Ödeme işlenirken bir sorun oluştu.", 500);
  }
}

function resolvePlanType(amount: number) {
  const rounded = Math.round(amount);
  if (rounded >= 3999) {
    return "office" as const;
  }
  if (rounded >= 1499) {
    return "pro" as const;
  }
  if (rounded >= 999) {
    return "basic" as const;
  }
  return null;
}

