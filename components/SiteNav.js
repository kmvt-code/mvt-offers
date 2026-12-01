// The header links shared by every advisor-facing page. Covert Fares is
// Chris's separate board; it opens in a new tab so advisors keep their place.
export const COVERT_FARES_URL = 'https://ai.montecitovillagetravel.com/covert-fares';

export default function SiteNav({ active, newsCount = 0 }) {
  return (
    <nav className="site-nav" aria-label="Advisor resources">
      <a href="/" className={active === 'offers' ? 'active' : undefined}>Offers</a>
      <a href="/news" className={active === 'news' ? 'active' : undefined}>
        Supplier News{newsCount > 0 && <span className="nav-count">{newsCount}</span>}
      </a>
      <a href={COVERT_FARES_URL} target="_blank" rel="noopener noreferrer">
        Covert Fares<span className="nav-external" aria-hidden="true">↗</span>
      </a>
    </nav>
  );
}
