import { AnalysisFilters, AnalysisMetrics } from "@/lib/analyzer";

export type ActionContext = {
  focus?: {
    highlightDeals?: boolean;
    onlyFsbo?: boolean;
    excludeFsbo?: boolean;
    category?: string | null;
    keywords?: string[];
  };
};

export type ActionRecommendation = {
  insight: string;
  recommendation: string;
  actions: string[];
};

export function generateActionRecommendation(
  metrics: AnalysisMetrics,
  filters: AnalysisFilters,
  context: ActionContext = {}
): ActionRecommendation {
  const parts: string[] = [];

  if (metrics.total === 0) {
    parts.push("Seçilen kriterlere uygun ilan bulunamadı.");
  } else {
    parts.push(
      `Analizde ${metrics.total} ilan var, ortalama fiyat ${formatCurrency(
        metrics.avgPrice
      )} seviyesinde.`
    );
  }

  if (metrics.topLocations.length) {
    parts.push(`Öne çıkan lokasyonlar: ${metrics.topLocations.join(", ")}.`);
  }

  if (metrics.suspicious.length > 0) {
    parts.push(
      `${metrics.suspicious.length} ilan fiyat açısından aykırı; detaylı inceleme önerilir.`
    );
  }

  if (filters.exclude_fsbo) {
    parts.push("FSBO ilanları hariç tutuldu.");
  } else if (context.focus?.onlyFsbo) {
    parts.push("Sadece FSBO (sahibinden) ilanlara odaklanıldı.");
  }

  const actions: string[] = [];

  if (metrics.suspicious.length > 0) {
    actions.push("Fiyatı aykırı ilanları kontrol ederek satıcıyla pazarlık fırsatlarını değerlendirin.");
  }

  if (context.focus?.highlightDeals || metrics.avgPrice === 0) {
    actions.push("Uygun fiyatlı ilanları CSV olarak indirip ekip içinde paylaşın.");
  }

  if (context.focus?.category === "arsa") {
    actions.push("Arsa ilanlarını yatırım potansiyeline göre gruplayın ve favorisinde saklayın.");
  } else if (context.focus?.category === "daire") {
    actions.push("Daire ilanlarını oda sayısı ve konuma göre etiketleyin.");
  }

  if (!actions.length) {
    actions.push(
      "Analiz sonucunu PDF olarak indirip müşterinizle paylaşın veya filtreyi kaydederek tekrar kullanın."
    );
  }

  return {
    insight: parts.join(" "),
    recommendation: actions[0],
    actions,
  };
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

