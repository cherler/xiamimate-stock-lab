import { createContext } from "react";
import type { ReactNode } from "react";

/** A read-only execution study can participate in company navigation without creating a watchlist record. */
export interface PublishedStudy {
  companyId: number;
  symbol: string;
  name: string;
  homeEntry: ReactNode;
  archiveEntry: ReactNode;
  workspace: ReactNode;
}

export const PublishedStudyContext = createContext<PublishedStudy | null>(null);

export function matchesStudy(study: PublishedStudy | null, query: string) {
  return Boolean(study && (study.name.includes(query.trim()) || study.symbol.includes(query.trim())));
}
