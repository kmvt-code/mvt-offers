import { cache } from 'react';
import { notFound } from 'next/navigation';
import { loadWave, keyMatches } from '../../../lib/wave';
import WavePage from '../../../components/WavePage';
import './wave.css';

// Unlisted: no link from the rest of the site, no search indexing, and any
// other address under /wave is a plain 404. Read fresh on every visit, so a
// save in /admin/wave shows straight away.
export const dynamic = 'force-dynamic';

const load = cache(loadWave);

export async function generateMetadata({ params }) {
  const { content } = await load();
  if (!keyMatches(params.key, content)) return {};
  return {
    title: `${content.title} | MVT Offer Library`,
    description: 'For Montecito Village Travel advisors',
    robots: { index: false, follow: false, nocache: true },
    // Keeps the address out of the logs of the sites this page links to.
    referrer: 'no-referrer'
  };
}

export default async function Page({ params }) {
  const { content, results } = await load();
  if (!keyMatches(params.key, content)) notFound();
  return <WavePage content={content} results={results} />;
}
