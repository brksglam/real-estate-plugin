import { Schema, model, models, Document, Types } from "mongoose";

export interface ISavedFilter extends Document {
  userId: Types.ObjectId;
  name: string;
  query: string;
  filters: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const SavedFilterSchema = new Schema<ISavedFilter>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    query: { type: String, required: true },
    filters: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const SavedFilter =
  models.SavedFilter || model<ISavedFilter>("SavedFilter", SavedFilterSchema);

