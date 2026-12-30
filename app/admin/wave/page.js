import { redirect } from 'next/navigation';
import { isAuthed } from '../../../lib/auth';
import { loadWave } from '../../../lib/wave';
import WaveAdmin from '../../../components/WaveAdmin';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Wave Season | MVT Admin' };

export default async function WaveAdminPage() {
  if (!isAuthed()) redirect('/admin/login');
  const { content, results } = await loadWave();

  return (
    <>
      <div className="admin-bar">
        <div className="container admin-bar-inner">
          <a href="/admin" style={{ fontFamily: "'DM Serif Display', serif", fontSize: 18 }}>MVT Admin</a>
          <a href="/admin">Back to offers</a>
        </div>
      </div>
      <main className="container" style={{ paddingBottom: 60 }}>
        {content
          ? <WaveAdmin
              path={`/wave/${content.path_key}`}
              partners={content.partners.map(({ slug, name, covert, exclusive, wave }) => ({ slug, name, covert, exclusive, wave }))}
              results={results}
            />
          : <div className="empty">The Wave page has no content in Supabase yet.</div>}
      </main>
    </>
  );
}
