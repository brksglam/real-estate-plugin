export type OpportunityAssessment = {
  isOpportunity: boolean;
  deltaAgainstAverage: number;
  score: number;
};

export function calculateOpportunity(
  price: number,
  averagePrice: number
): OpportunityAssessment {
  if (!price || !averagePrice || averagePrice <= 0) {
    return { isOpportunity: false, deltaAgainstAverage: 0, score: 0 };
  }

  const delta = price - averagePrice;
  const ratio = price / averagePrice;
  const isOpportunity = ratio <= 0.8;

  const score = Math.min(
    100,
    Math.max(0, Math.round((1 - ratio) * 100))
  );

  return {
    isOpportunity,
    deltaAgainstAverage: delta,
    score,
  };
}

