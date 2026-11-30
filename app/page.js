import { supabasePublic } from '../lib/supabase';
import OfferList from '../components/OfferList';
import LastUpdated from '../components/LastUpdated';
import Announcement from '../components/Announcement';
import { currentAnnouncement } from '../lib/announcement';

export const revalidate = 60;

export default async function HomePage() {
  const announcementPromise = currentAnnouncement();
  // Count for the Supplier News link. Row level security limits it to
  // published, unexpired items, the same ones /news shows.
  const newsCountPromise = supabasePublic
    .from('supplier_updates').select('id', { count: 'exact', head: true })
    .then(r => r.count || 0, () => 0);
  const { data: offers } = await supabasePublic
    .from('offers')
    .select('id, vendor, supplier_type, audience, offer_overview, offer_start_date, offer_end_date, end_date_source, travel_start_window, travel_end_window, attachment_urls, voyage_list, offer_details, client_facing_content, pinned, tags, updated_at')
    .eq('status', 'published')
    .order('pinned', { ascending: false })
    .order('created_at', { ascending: false });

  // Find the most recent updated_at across all published offers
  let lastUpdated = null;
  if (offers && offers.length > 0) {
    lastUpdated = offers.reduce((latest, o) => {
      if (!o.updated_at) return latest;
      return !latest || o.updated_at > latest ? o.updated_at : latest;
    }, null);
  }

  const announcement = await announcementPromise;
  const newsCount = await newsCountPromise;

  return (
    <>
      <header className="site-header">
        <div className="container site-header-inner">
          <a href="/" className="site-brand">
            <div className="site-brand-mark">M</div>
            <div>
              <div className="site-brand-title">Offer Library</div>
              <div className="site-brand-sub">Montecito Village Travel</div>
            </div>
          </a>
          <nav className="site-nav">
            <a href="/" className="active">Offers</a>
            <a href="/news">Supplier News{newsCount > 0 && <span className="nav-count">{newsCount}</span>}</a>
          </nav>
          {lastUpdated && <LastUpdated timestamp={lastUpdated} />}
        </div>
      </header>

      <Announcement message={announcement} />

      <main className="main">
        <div className="container">
          <OfferList offers={offers || []} />
        </div>
      </main>

      <footer className="footer">
        <div className="container">
          MVT Offer Library · Internal use only · Updated automatically from offers@
          <div className="footer-note">
            All dates are shown in Pacific time, the same dates the supplier submitted.
            They do not shift with your device&rsquo;s location or timezone.
          </div>
        </div>
      </footer>
    </>
  );
}
