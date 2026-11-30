import type { Metadata } from 'next';
import { loadRadar } from '../../lib/radar';
import { essentials, ESSENTIALS_RULES } from '../../lib/essentials';
import { fmtNum } from '../../lib/query';
import { ErrorPanel } from '../../components/parts';
import Essentials from './Essentials';

export const metadata: Metadata = {
  title: 'AI Essentials',
  description: 'Widely used, stable and actively maintained AI tools for developers, ranked by adoption rather than momentum.',
  alternates: { canonical: '/essentials/' },
};

export default function EssentialsPage() {
  const res = loadRadar();
  if (!res.ok) return <ErrorPanel message={res.error} />;
  const d = res.data;
  // Same payload trimming as Explore: no explanation lines, shorter descriptions.
  const repositories = essentials(d).map((r) => ({
    ...r,
    explanation: [],
    description: r.description && r.description.length > 100 ? `${r.description.slice(0, 97)}...` : r.description,
  }));
  return (
    <main className="wrap">
      <header className="page-head">
        <p className="eyebrow">AI Essentials</p>
        <h1>Proven AI tools for developers</h1>
        <p className="lead">
          Widely used, stable and still maintained: at least {fmtNum(ESSENTIALS_RULES.minStars)} stars, at least one year old, and pushed within the last{' '}
          {ESSENTIALS_RULES.maxPushDaysAgo} days. Libraries, frameworks, apps, MCP servers, skills and plugins only; lists, courses and tutorials are left out.
          Ranked by total stars, not by momentum.
        </p>
      </header>
      <Essentials data={{ categories: d.categories, repositories }} />
    </main>
  );
}
