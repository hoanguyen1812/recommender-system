"use client";

import { isYardstick } from "@/content/labels";
import { useAlgorithms } from "@/lib/api/queries";

export function useShowsMatchScore(algorithmId: string): boolean {
  const { data: algorithms = [] } = useAlgorithms();
  const algorithm = algorithms.find((candidate) => candidate.id === algorithmId);
  return algorithm ? !isYardstick(algorithm) : true;
}
