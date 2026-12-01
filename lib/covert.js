// Covert, focus and private fare programs live on Chris's Covert Fares board
// (components/SiteNav COVERT_FARES_URL), not in the offer library.
//
// The extraction prompt labels these "ignore". This is the second check, run on
// the AI's summary and its quoted benefit line only. The email subject and the
// full terms are left out on purpose: they mention "preferred fares" in
// passing on ordinary offers (an Explora gift card incentive, Nov 2026).

const COVERT_PATTERN = /\b(covert|focus fares?|preferred fares?|flex fares?|private (fares?|pricing|rates?)|edo|exclusive departure offers?)\b/i;

export function isCovertFare(rec) {
  const text = [rec.offer_overview, rec.evidence && rec.evidence.benefit_quote, rec.benefit_quote]
    .filter(Boolean).join(' ');
  return COVERT_PATTERN.test(text);
}
