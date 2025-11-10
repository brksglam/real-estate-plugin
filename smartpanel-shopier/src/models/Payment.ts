import { Schema, model, models, Document, Types } from "mongoose";
import type { PlanType } from "./User";

export interface IPayment extends Document {
  userId: Types.ObjectId;
  transactionId: string;
  amount: number;
  status: "pending" | "paid" | "failed";
  date: Date;
  plan: PlanType;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    transactionId: { type: String, required: true, unique: true },
    amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ["pending", "paid", "failed"],
      default: "pending",
    },
    date: { type: Date, default: Date.now },
    plan: {
      type: String,
      enum: ["trial", "basic", "pro", "office"],
      required: true,
    },
  },
  { timestamps: true }
);

export const Payment =
  models.Payment || model<IPayment>("Payment", PaymentSchema);

