import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EssentialsView } from '../app/essentials/Essentials';
import { essentials, ESSENTIALS_RULES, isEssential, isLearningResource, pushedDaysAgo } from '../lib/essentials';
import type { PublicDataset, PublicRepository } from '../lib/radar';

function repo(id: string, over: Partial<PublicRepository> = {}): PublicRepository {
  return {
    id,
    fullName: `o/tool${id}`,
    url: `https://github.com/o/tool${id}`,
    description: 'A library for running LLM agents',
    language: 'Python',
    stars: 20000,
    classification: { topLevel: 'AI', categories: ['llm'] },
    growth7d: 10,
    growth30d: 40,
    velocity7d: 1.4,
    velocity30d: 1.3,
    score: 10,
    trend: 'STEADY',
    flags: { rising: false, sustained: false, newEntrant: false, mover: null },
    summary: 'Gained 10 stars in 7 days.',
    growth90d: 100,
    velocity90d: 1.1,
    growthPercent7d: 1,
    priorVelocity: 1,
    accelerationRatio: 1.4,
    velocityDelta: 0.1,
    ageDays: 900,
    explanation: ['+10 stars in 7 days (1.4/day)', 'recently active: last push 3 days ago'],
    ...over,
  };
}

describe('AI Essentials rules', () => {
  it('reads the last push from the engine explanation line, active or not', () => {
    expect(pushedDaysAgo(repo('1'))).toBe(3);
    expect(pushedDaysAgo(repo('1', { explanation: ['not recently active: last push 200 days ago'] }))).toBe(200);
    expect(pushedDaysAgo(repo('1', { explanation: [] }))).toBeNull();
  });

  it('requires AI scope, stars, age and recent activity, each boundary inclusive', () => {
    expect(isEssential(repo('1'))).toBe(true);
    expect(isEssential(repo('1', { classification: { topLevel: 'BOTH', categories: ['llm'] } }))).toBe(true);
    expect(isEssential(repo('1', { classification: { topLevel: 'ENGINEERING', categories: ['testing'] } }))).toBe(false);
    expect(isEssential(repo('1', { classification: null }))).toBe(false);
    expect(isEssential(repo('1', { stars: ESSENTIALS_RULES.minStars }))).toBe(true);
    expect(isEssential(repo('1', { stars: ESSENTIALS_RULES.minStars - 1 }))).toBe(false);
    expect(isEssential(repo('1', { ageDays: ESSENTIALS_RULES.minAgeDays }))).toBe(true);
    expect(isEssential(repo('1', { ageDays: ESSENTIALS_RULES.minAgeDays - 1 }))).toBe(false);
    expect(isEssential(repo('1', { explanation: [`recently active: last push ${ESSENTIALS_RULES.maxPushDaysAgo} days ago`] }))).toBe(true);
    expect(isEssential(repo('1', { explanation: [`not recently active: last push ${ESSENTIALS_RULES.maxPushDaysAgo + 1} days ago`] }))).toBe(false);
    expect(isEssential(repo('1', { explanation: [] }))).toBe(false);
  });

  it('leaves out archived and stale records', () => {
    expect(isEssential(repo('1', { trend: 'EXCLUDED' }))).toBe(false);
    expect(isEssential(repo('1', { lifecycle: 'STALE' }))).toBe(false);
  });

  it('leaves out lists, courses, books and prompt collections, but keeps real tools', () => {
    const learning: [string, string][] = [
      ['o/awesome-mcp-servers', 'A collection of MCP servers.'],
      ['o/generative-ai-for-beginners', '21 Lessons'],
      ['o/LLMs-from-scratch', 'Implement an LLM'],
      ['o/system_prompts_leaks', 'Documented system prompts'],
      ['o/claude-code-best-practice', 'practice'],
      ['o/mlops-zoomcamp', 'Free MLOps course'],
      ['o/learnopencv', 'Learn OpenCV'],
      ['o/AIMLInterviews', 'A Comprehensive Guide'],
      ['o/best-of-ml-python', 'A ranked list of awesome libraries'],
      ['o/x', 'A curated list of modern Generative AI projects'],
    ];
    for (const [fullName, description] of learning) expect(isLearningResource({ fullName, description }), fullName).toBe(true);
    const tools: [string, string | null][] = [
      ['scikit-learn/scikit-learn', 'scikit-learn: machine learning in Python'],
      ['Future-House/paper-qa', 'High accuracy RAG for answering questions from scientific documents'],
      ['kedro-org/kedro', 'Kedro is a toolbox for production-ready data science. It uses software engineering best practices'],
      ['ollama/ollama', 'Get up and running with large language models.'],
      ['o/mcp-server', null],
    ];
    for (const [fullName, description] of tools) expect(isLearningResource({ fullName, description }), fullName).toBe(false);
  });

  it('ranks by total stars with a deterministic name tie-break, never by momentum', () => {
    const rows = essentials({
      repositories: [
        repo('1', { fullName: 'b/b', stars: 9000, score: 99 }),
        repo('2', { fullName: 'a/a', stars: 9000, score: 1 }),
        repo('3', { fullName: 'c/c', stars: 50000, score: 0 }),
        repo('4', { fullName: 'd/awesome-ai', stars: 90000 }),
      ],
    });
    expect(rows.map((r) => r.fullName)).toEqual(['c/c', 'a/a', 'b/b']);
  });
});

describe('AI Essentials view', () => {
  const data: Pick<PublicDataset, 'categories'> & { repositories: PublicRepository[] } = {
    categories: [
      { slug: 'llm', name: 'LLM', domain: 'ai' },
      { slug: 'mcp', name: 'MCP', domain: 'ai' },
      { slug: 'rag', name: 'RAG', domain: 'ai' },
      { slug: 'testing', name: 'Testing', domain: 'engineering' },
    ],
    repositories: [repo('1', { fullName: 'a/one' }), repo('2', { fullName: 'b/two', classification: { topLevel: 'AI', categories: ['mcp'] } })],
  };
  const view = (q: string) => renderToStaticMarkup(<EssentialsView data={data} params={new URLSearchParams(q)} />);

  it('shows all essentials and only the AI categories that have any', () => {
    const html = view('');
    expect(html).toContain('a/</span>one');
    expect(html).toContain('b/</span>two');
    expect(html).toContain('>LLM<');
    expect(html).toContain('>MCP<');
    expect(html).not.toContain('>RAG<');
    expect(html).not.toContain('>Testing<');
  });

  it('filters by category from the URL and falls back on an unknown one', () => {
    const html = view('category=mcp');
    expect(html).toContain('b/</span>two');
    expect(html).not.toContain('a/</span>one');
    const bad = view('category=nope');
    expect(bad).toContain('Showing all AI essentials');
    expect(bad).toContain('a/</span>one');
  });

  it('pages at 30 with a show-more link', () => {
    const many = Array.from({ length: 35 }, (_, i) => repo(String(i), { fullName: `o/t${String(i).padStart(2, '0')}` }));
    const html = renderToStaticMarkup(<EssentialsView data={{ ...data, repositories: many }} params={new URLSearchParams('')} />);
    expect(html).toContain('Show more (5 left)');
    expect(html).toContain('n=60');
    expect(html).toMatch(/href="\/essentials\/?\?n=60"/);
  });
});

describe('AI Essentials does not touch production ranking', () => {
  it('is a frontend view: no pipeline, momentum or query module imports it', () => {
    for (const f of ['src/momentum/dataset.ts', 'src/momentum/engine.ts', 'scripts/momentum/index.ts', 'src/pipeline/gate.ts', 'lib/query.ts']) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/essentials/);
    }
  });
  it('is linked from the navigation and the sitemap; Engineering stays Coming soon', () => {
    const nav = readFileSync('components/NavLinks.tsx', 'utf8');
    expect(nav).toContain("'/essentials/'");
    expect(nav).toContain('Coming soon');
    expect(readFileSync('app/sitemap.ts', 'utf8')).toContain("'/essentials/'");
  });
});
