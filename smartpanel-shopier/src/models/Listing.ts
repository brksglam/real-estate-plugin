import { Schema, model, models, Document, Types } from "mongoose";

export interface IListing extends Document {
  userId: Types.ObjectId;
  analysisId?: Types.ObjectId | null;
  title: string;
  description: string;
  price: number;
  area?: number | null;
  pricePerSqm?: number | null;
  location: string;
  city?: string | null;
  district?: string | null;
  neighborhood?: string | null;
  fsbo: boolean;
  fsboConfidence?: number;
  opportunityScore?: number;
  postedAt?: Date | null;
  sourceUrl?: string | null;
  source?: "sahibinden" | "hepsiemlak" | "unknown";
  importedVia?: "manual" | "sidepanel" | "api" | "extension";
  keywords?: string[];
  filterHash?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const ListingSchema = new Schema<IListing>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    analysisId: { type: Schema.Types.ObjectId, ref: "AnalysisResult" },
    title: { type: String, required: true },
    description: { type: String, required: true },
    price: { type: Number, required: true },
    area: { type: Number, default: null },
    pricePerSqm: { type: Number, default: null },
    location: { type: String, required: true },
    city: { type: String, default: null },
    district: { type: String, default: null },
    neighborhood: { type: String, default: null },
    fsbo: { type: Boolean, default: false },
    fsboConfidence: { type: Number, default: 0 },
    opportunityScore: { type: Number, default: 0 },
    postedAt: { type: Date, default: null },
    sourceUrl: { type: String, default: null },
    source: {
      type: String,
      enum: ["sahibinden", "hepsiemlak", "unknown"],
      default: "unknown",
    },
    importedVia: {
      type: String,
      enum: ["manual", "sidepanel", "api", "extension"],
      default: "extension",
    },
    keywords: { type: [String], default: [] },
    filterHash: { type: String, default: null, index: true },
  },
  { timestamps: true }
);

export const Listing =
  models.Listing || model<IListing>("Listing", ListingSchema);

