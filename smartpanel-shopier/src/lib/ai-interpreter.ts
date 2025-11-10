import OpenAI from "openai";

import type { AnalysisMetrics } from "./analyzer";

let cachedClient: OpenAI | null | undefined;

function getClient() {
  if (cachedClient === undefined) {
    if (!process.env.OPENAI_API_KEY) {
      cachedClient = null;
    } else {
      cachedClient = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
      });
    }
  }
  return cachedClient;
}

type SummaryContext = {
  averagePrice?: number;
  fsboRate?: number;
  opportunityRate?: number;
};

export async function summarizeAnalysis(
  metrics: AnalysisMetrics,
  context: SummaryContext = {}
) {
  const client = getClient();
  if (!client) {
    return buildFallbackSummary(metrics, context);
  }

  const prompt = [
    "Kısa, profesyonel ve Türkçe bir rapor yaz.",
    "Gayrimenkul ilan analizinin ana bulgularını 2-3 cümlede özetle.",
    "Sayılara atıf yaparken yaklaşık değerleri kullan, rapor tonunu analitik tut.",
    "",
    JSON.stringify(
      {
        totalListings: metrics.totalListings,
        averagePrice: context.averagePrice ?? metrics.avgPrice,
        fsboRate: metrics.fsboRate,
        opportunityRate: metrics.opportunityRate,
        fsboCount: metrics.fsboCount,
        opportunityCount: metrics.opportunityCount,
        topTrend: metrics.trend.slice(-3),
      },
      null,
      2
    ),
  ].join("\n");

  try {
    const completion = await client.responses.create({
      model: "gpt-4o-mini",
      input: prompt,
      max_output_tokens: 250,
    });
    const text = completion.output_text?.trim();
    if (text) {
      return text;
    }
  } catch (error) {
    console.error("[AI] summarizeAnalysis error:", error);
  }

  return buildFallbackSummary(metrics, context);
}

export async function recommendNextAction(metrics: AnalysisMetrics) {
  const client = getClient();
  if (!client) {
    return buildFallbackRecommendations(metrics);
  }

  const prompt = [
    "Analiz çıktısını değerlendir ve en fazla üç adet aksiyon önerisi üret.",
    "Önerileri kısa cümlelerle ve Türkçe olarak yaz.",
    "Varsa FSBO oranı, fırsat oranı ve lokasyon yoğunluğunu dikkate al.",
    "",
    JSON.stringify(
      {
        fsboRate: metrics.fsboRate,
        opportunityRate: metrics.opportunityRate,
        regionalDensity: metrics.regionalDensity,
        keywordFrequency: Object.entries(metrics.keywordFrequency)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5),
        averagePrice: metrics.avgPrice,
        averageSqm: metrics.avgPricePerSqm,
      },
      null,
      2
    ),
  ].join("\n");

  try {
    const completion = await client.responses.create({
      model: "gpt-4o-mini",
      input: prompt,
      max_output_tokens: 200,
    });
    const text = completion.output_text?.trim();
    if (text) {
      return text
        .split(/\n|\r/g)
        .map((line) => line.replace(/^\d+[\).:-]\s*/, "").trim())
        .filter((line) => line.length > 0)
        .slice(0, 3);
    }
  } catch (error) {
    console.error("[AI] recommendNextAction error:", error);
  }

  return buildFallbackRecommendations(metrics);
}

function buildFallbackSummary(
  metrics: AnalysisMetrics,
  context: SummaryContext
) {
  const averagePrice = context.averagePrice ?? metrics.avgPrice;
  const parts: string[] = [];

  if (metrics.totalListings > 0) {
    parts.push(
      `${metrics.totalListings} ilan üzerinde yapılan analizde ortalama fiyat ${formatCurrency(
        averagePrice
      )} seviyesinde.`
    );
  } else {
    parts.push("Analiz için geçerli ilan bulunamadı.");
  }

  parts.push(
    `FSBO oranı yaklaşık %${Math.round(metrics.fsboRate * 100)} olarak ölçüldü.`
  );

  if (metrics.opportunityCount > 0) {
    parts.push(
      `${metrics.opportunityCount} ilan ortalama fiyatın %20 altında konumlanarak fırsat potansiyeli taşıyor.`
    );
  } else {
    parts.push("Belirgin bir fiyat avantajı sunan ilan tespit edilmedi.");
  }

  return parts.join(" ");
}

function buildFallbackRecommendations(metrics: AnalysisMetrics) {
  const recs: string[] = [];

  if (metrics.opportunityRate < 0.15) {
    recs.push("Fırsat sayısı düşük olduğu için fiyat aralığını genişletmeyi deneyin.");
  }

  const denseRegion = metrics.regionalDensity[0];
  if (denseRegion) {
    recs.push(`En yoğun ilçe ${denseRegion.label}; bu bölgede detaylı saha çalışması planlayın.`);
  }

  if (metrics.fsboRate > 0.4) {
    recs.push("Sahibinden ilan oranı yüksek, doğrudan satıcı iletişimine ağırlık verin.");
  }

  if (!recs.length) {
    recs.push("Filtre kriterlerini daraltarak daha odaklı bir analiz çalıştırmayı düşünün.");
  }

  return recs.slice(0, 3);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(value || 0);
}



