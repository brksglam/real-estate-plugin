import { Queue, Worker, QueueScheduler, JobsOptions } from "bullmq";
import type { Job } from "bullmq";
import type { Cookie } from "playwright";
import { Types } from "mongoose";

import { getRedisConnection } from "@/lib/redis";
import { connectDB } from "@/lib/mongoose";
import { AnalysisResult } from "@/models/AnalysisResult";
import { analyzeListings, AnalyzerFilters } from "@/lib/analyzer";
import { scrapeListingsFromFilter } from "@/lib/scraper";
import { summarizeAnalysis, recommendNextAction } from "@/lib/ai-interpreter";

type AnalyzeJobData = {
  analysisId: string;
  userId: string;
  filterUrl: string;
  rawFilters?: Record<string, unknown>;
  cookies?: Cookie[];
};

type AnalyzeJobReturn = {
  analysisId: string;
};

type AnalyzeJobProgress = {
  percent: number;
  stage: string;
};

const QUEUE_NAME = "smartpanel:analyze";

declare global {
  // eslint-disable-next-line no-var
  var __smartpanelAnalyzeQueue: Queue<AnalyzeJobData, AnalyzeJobReturn, AnalyzeJobProgress> | undefined;
  // eslint-disable-next-line no-var
  var __smartpanelAnalyzeWorkerInitialized: boolean | undefined;
  // eslint-disable-next-line no-var
  var __smartpanelAnalyzeScheduler: QueueScheduler | undefined;
}

const connection = getRedisConnection();

export function getAnalyzeQueue() {
  if (!global.__smartpanelAnalyzeQueue) {
    global.__smartpanelAnalyzeQueue = new Queue<AnalyzeJobData, AnalyzeJobReturn, AnalyzeJobProgress>(
      QUEUE_NAME,
      {
        connection,
      }
    );
  }

  if (!global.__smartpanelAnalyzeScheduler) {
    global.__smartpanelAnalyzeScheduler = new QueueScheduler(QUEUE_NAME, {
      connection,
    });
  }

  if (!global.__smartpanelAnalyzeWorkerInitialized) {
    initializeWorker();
    global.__smartpanelAnalyzeWorkerInitialized = true;
  }

  return global.__smartpanelAnalyzeQueue;
}

export async function enqueueAnalyzeJob(data: AnalyzeJobData, options?: JobsOptions) {
  const queue = getAnalyzeQueue();
  await connectDB();
  const job = await queue.add("analyze", data, {
    removeOnComplete: true,
    removeOnFail: 25,
    attempts: 1,
    ...options,
  });

  return job;
}

function initializeWorker() {
  // eslint-disable-next-line no-new
  new Worker<AnalyzeJobData, AnalyzeJobReturn, AnalyzeJobProgress>(
    QUEUE_NAME,
    async (job) => processJob(job),
    {
      connection,
    }
  );
}

async function processJob(job: Job<AnalyzeJobData, AnalyzeJobReturn, AnalyzeJobProgress>) {
  const start = Date.now();
  await connectDB();

  const analysisId = job.data.analysisId;

  try {
    await markProgress(job, analysisId, 10, "Scraping başlatıldı");

    const cookies = job.data.cookies;
    const scraped = await scrapeListingsFromFilter(job.data.filterUrl, {
      cookies,
    });

    await markProgress(job, analysisId, 50, "Veriler analiz ediliyor");

    const filters: AnalyzerFilters = {
      filterUrl: job.data.filterUrl,
      rawFilters: job.data.rawFilters,
    };

    const analysis = await analyzeListings(scraped, filters, {
      persist: true,
      userId: new Types.ObjectId(job.data.userId),
      analysisId: new Types.ObjectId(analysisId),
    });

    await markProgress(job, analysisId, 80, "Rapor çıkarılıyor");

    const aiEnabled = process.env.AI_COMMENT_ENABLED !== "false";
    let summary: string | null = null;
    let recommendations: string[] = [];
    let aiUsed = false;

    if (aiEnabled) {
      const aiSummary = await summarizeAnalysis(analysis.metrics, {
        averagePrice: analysis.metrics.avgPrice,
        fsboRate: analysis.metrics.fsboRate,
        opportunityRate: analysis.metrics.opportunityRate,
      });
      const nextActions = await recommendNextAction(analysis.metrics);
      summary = aiSummary?.trim() || null;
      recommendations = nextActions;
      aiUsed = Boolean(summary && recommendations.length);
    }

    await AnalysisResult.findByIdAndUpdate(analysisId, {
      $set: {
        status: "completed",
        progress: 100,
        stage: "Tamamlandı",
        durationMs: Date.now() - start,
        completedAt: new Date(),
        aiSummary: summary,
        aiNextActions: recommendations,
        aiGeneratedAt: summary ? new Date() : null,
        aiUsed,
      },
    });

    await job.updateProgress({ percent: 100, stage: "Tamamlandı" });

    return { analysisId };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Bilinmeyen hata";
    await AnalysisResult.findByIdAndUpdate(analysisId, {
      $set: {
        status: "failed",
        stage: message,
        progress: 100,
        completedAt: new Date(),
      },
    });
    throw error;
  }
}

async function markProgress(
  job: Job<AnalyzeJobData, AnalyzeJobReturn, AnalyzeJobProgress>,
  analysisId: string,
  percent: number,
  stage: string
) {
  const update: Record<string, unknown> = {
    status: percent >= 100 ? "completed" : "processing",
    progress: percent,
    stage,
  };

  if (percent === 10) {
    update.startedAt = new Date();
  }

  await AnalysisResult.findByIdAndUpdate(analysisId, {
    $set: update,
  });
  await job.updateProgress({ percent, stage });
}


