'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { filterRepositories } from '../../lib/query';
import { EmptyState, RepoCard } from '../../components/parts';
import type { ExplorerData } from '../explore/Explorer';

const PAGE = 30;

function href(p: { category: string | null; n?: number }): string {
  const q = new URLSearchParams();
  if (p.category) q.set('category', p.category);
  if (p.n && p.n > PAGE) q.set('n', String(p.n));
  const s = q.toString();
  return `/essentials/${s ? `?${s}` : ''}`;
}

/** Rows arrive already filtered and ranked by stars; the URL only picks a category and the page size. */
export function EssentialsView({ data, params }: { data: ExplorerData; params: URLSearchParams }) {
  const present = new Set(data.repositories.flatMap((r) => r.classification?.categories ?? []));
  const aiCats = (data.categories ?? []).filter((c) => c.domain === 'ai' && present.has(c.slug));
  const catParam = params.get('category');
  const category = aiCats.some((c) => c.slug === catParam) ? catParam : null;
  const unknownCategory = catParam !== null && category === null;
  const nRaw = Number(params.get('n'));
  const n = Number.isFinite(nRaw) && nRaw >= PAGE ? Math.min(Math.floor(nRaw), 2000) : PAGE;

  const rows = filterRepositories(data.repositories, { category });
  const shown = rows.slice(0, n);

  return (
    <>
      {unknownCategory ? (
        <p className="notice" role="status">
          No essentials in category &quot;{catParam}&quot;. Showing all AI essentials.
        </p>
      ) : null}
      <div className="controls">
        <nav aria-label="Filter by category" className="cg">
          <span className="cl">Category</span>
          <div className="seg scroll">
            <Link href={href({ category: null })} className="pill" aria-current={category === null ? 'true' : undefined}>
              All AI
            </Link>
            {aiCats.map((c) => (
              <Link key={c.slug} href={href({ category: c.slug })} className="pill" aria-current={category === c.slug ? 'true' : undefined}>
                {c.name}
              </Link>
            ))}
          </div>
        </nav>
      </div>
      <p className="resultbar" role="status">
        <span>
          <b className="num">{rows.length.toLocaleString('en-US')}</b> essential repositories, most stars first
        </span>
      </p>
      <h2 className="sr">Results</h2>
      {shown.length === 0 ? (
        <EmptyState>No essential repositories in this category.</EmptyState>
      ) : (
        <div className="grid">
          {shown.map((r, i) => (
            <RepoCard key={r.id} repo={r} data={data} index={i} showAge />
          ))}
        </div>
      )}
      {rows.length > shown.length ? (
        <p className="more">
          <Link className="linkbtn" href={href({ category, n: n + PAGE })}>
            Show more ({rows.length - shown.length} left)
          </Link>
        </p>
      ) : null}
    </>
  );
}

function FromUrl({ data }: { data: ExplorerData }) {
  return <EssentialsView data={data} params={useSearchParams()} />;
}

export default function Essentials({ data }: { data: ExplorerData }) {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <FromUrl data={data} />
    </Suspense>
  );
}
