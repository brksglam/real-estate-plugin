"use client";

import { useState } from "react";

import { AnalyzeResult } from "@/components/AnalyzeResult";
import { FilterForm } from "@/components/FilterForm";
import type { AnalysisPayload } from "@/lib/analyzer";

type AnalyzeResponse = {
  status: "success" | "error";
  message?: string;
  data?: AnalysisPayload;
};

export function AnalyzeClient() {
  const [analysis, setAnalysis] = useState<AnalysisPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAnalyze({ filterUrl }: { filterUrl: string }) {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/analyze/url", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ filterUrl }),
      });

      const data = (await response.json()) as AnalyzeResponse;
      if (!response.ok || data.status !== "success" || !data.data) {
        throw new Error(data.message ?? "Analiz başarısız oldu.");
      }

      setAnalysis(data.data);
    } catch (err) {
      setAnalysis(null);
      setError(err instanceof Error ? err.message : "Analiz sırasında hata oluştu.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <FilterForm onSubmit={handleAnalyze} loading={loading} />
      {error ? (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      ) : null}
      <AnalyzeResult data={analysis} loading={loading} />
    </div>
  );
}
