import { Schema, model, models, Document, Types } from "mongoose";

export type TeamRole = "agent" | "viewer";

export interface ISubUser extends Document {
  name: string;
  email: string;
  parentId: Types.ObjectId;
  role: TeamRole;
  createdAt: Date;
  updatedAt: Date;
}

const SubUserSchema = new Schema<ISubUser>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, lowercase: true },
    parentId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["agent", "viewer"], default: "viewer" },
  },
  { timestamps: true }
);

export const SubUser =
  models.SubUser || model<ISubUser>("SubUser", SubUserSchema);

