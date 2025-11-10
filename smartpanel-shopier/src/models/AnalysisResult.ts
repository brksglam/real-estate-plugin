import { Schema, model, models, Document, Types } from "mongoose";

export type AnalysisStatus = "queued" | "processing" | "completed" | "failed";

export interface IAnalysisResult extends Document {
  userId: Types.ObjectId;
  filterUrl: string;
  filters: Record<string, unknown>;
  metrics: {
    avgPrice: number;
    avgPricePerSqm: number;
    fsboRate: number;
    fsboCount: number;
    opportunityRate: number;
    opportunityCount: number;
    keywordFrequency: Record<string, number>;
    trend: Array<{ date: string; average: number }>;
    priceDistribution: Array<{ bucket: string; count: number }>;
    regionalDensity: Array<{ label: string; count: number }>;
    totalListings: number;
  };
  durationMs: number;
  source: "sahibinden" | "hepsiemlak";
  suspiciousCount: number;
  status: AnalysisStatus;
  progress: number;
  stage: string;
  startedAt?: Date | null;
  completedAt?: Date | null;
  aiSummary?: string | null;
  aiNextActions: string[];
  aiGeneratedAt?: Date | null;
  aiUsed: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const AnalysisResultSchema = new Schema<IAnalysisResult>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    filterUrl: { type: String, required: true },
    filters: { type: Schema.Types.Mixed, default: {} },
    metrics: {
      type: Schema.Types.Mixed,
      default: () => ({
        avgPrice: 0,
        avgPricePerSqm: 0,
        fsboRate: 0,
        fsboCount: 0,
        opportunityRate: 0,
        opportunityCount: 0,
        keywordFrequency: {},
        trend: [],
        priceDistribution: [],
        regionalDensity: [],
        totalListings: 0,
      }),
    },
    durationMs: { type: Number, default: 0 },
    source: {
      type: String,
      enum: ["sahibinden", "hepsiemlak"],
      required: true,
    },
    suspiciousCount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["queued", "processing", "completed", "failed"],
      default: "queued",
      index: true,
    },
    progress: { type: Number, default: 0 },
    stage: { type: String, default: "Hazırlanıyor" },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    aiSummary: { type: String, default: null },
    aiNextActions: { type: [String], default: [] },
    aiGeneratedAt: { type: Date, default: null },
    aiUsed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const AnalysisResult =
  models.AnalysisResult || model<IAnalysisResult>("AnalysisResult", AnalysisResultSchema);

