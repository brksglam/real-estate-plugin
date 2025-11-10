import { Schema, model, models, Document, Types } from "mongoose";

export type PlanType = "trial" | "basic" | "pro" | "office";

export interface IUserToken {
  token: string;
  expiresAt: Date;
}

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  isPaid: boolean;
  trialEndsAt: Date | null;
  planType: PlanType;
  subUsers: Types.ObjectId[];
  tokens: IUserToken[];
  createdAt: Date;
  updatedAt: Date;
}

const TokenSchema = new Schema<IUserToken>(
  {
    token: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { _id: false }
);

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true },
    isPaid: { type: Boolean, default: false },
    trialEndsAt: { type: Date, default: null },
    planType: {
      type: String,
      enum: ["trial", "basic", "pro", "office"],
      default: "trial",
    },
    subUsers: {
      type: [{ type: Schema.Types.ObjectId, ref: "SubUser" }],
      default: [],
    },
    tokens: { type: [TokenSchema], default: [] },
  },
  { timestamps: true }
);

export const User = models.User || model<IUser>("User", UserSchema);

