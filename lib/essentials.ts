import type { PublicDataset, PublicRepository } from './radar';
import { isAi } from './query';

/**
 * AI Essentials: widely used, stable AI repositories for developers.
 * A view over the public dataset only. It reads fields the momentum engine already publishes and changes no score,
 * trend, list or classification. Ranking is by adoption (total stars), not momentum.
 */
export const ESSENTIALS_RULES = {
  /** Widely used. */
  minStars: 5000,
  /** Survived at least a year. */
  minAgeDays: 365,
  /** Still maintained. */
  maxPushDaysAgo: 60,
} as const;

/** Days since the last push, from the engine's own explanation line; null when the line is absent. */
export function pushedDaysAgo(r: Pick<PublicRepository, 'explanation'>): number | null {
  for (const line of r.explanation ?? []) {
    const m = /^(?:not )?recently active: last push (\d+) days? ago$/.exec(line);
    if (m) return Number(m[1]);
  }
  return null;
}

// Learning material and link collections, not usable tools. Matched on the repository name and description.
const LEARNING_NAME = /(^|[-_.])(awesome|tutorials?|courses?|curriculum|book|papers|roadmap|cheat-?sheets?|interview|checklist|guides?|examples?|cookbook|recipes?|best-practices?|prompts?|leaks?|from-scratch|for-beginners)([-_.]|$)|^learn|beginners|interviews?$|zoomcamp/i;
const LEARNING_DESC =
  /\b(curated (list|collection)|awesome list|a list of|collection of (resources|papers|prompts|links|tutorials)|tutorials?\b|courses?\b|lessons?\b|curriculum|for beginners|from scratch|step[- ]by[- ]step guide|cheat ?sheet|interview questions|roadmap|system prompts|learning resources|study notes|book\b|ranked list|examples\b|sample code|comprehensive guide|edition\b)|指南|教程/i;

export function isLearningResource(r: Pick<PublicRepository, 'fullName' | 'description'>): boolean {
  const name = r.fullName.split('/')[1] ?? '';
  return LEARNING_NAME.test(name) || LEARNING_DESC.test(r.description ?? '');
}

export function isEssential(r: PublicRepository): boolean {
  if (!isAi(r)) return false;
  if (r.trend === 'EXCLUDED' || r.lifecycle === 'STALE') return false;
  if (r.stars < ESSENTIALS_RULES.minStars || r.ageDays < ESSENTIALS_RULES.minAgeDays) return false;
  const pushed = pushedDaysAgo(r);
  if (pushed === null || pushed > ESSENTIALS_RULES.maxPushDaysAgo) return false;
  return !isLearningResource(r);
}

/** Essential AI repositories, most stars first, ties by name so the order is deterministic. */
export function essentials(d: Pick<PublicDataset, 'repositories'>): PublicRepository[] {
  return d.repositories.filter(isEssential).sort((a, b) => b.stars - a.stars || a.fullName.localeCompare(b.fullName));
}
