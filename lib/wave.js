import crypto from 'crypto';
import { supabaseAdmin } from './supabase';
import { todayInPacific, MVT_TIME_ZONE } from './dates';

// The Wave Season page. This repo is public, so nothing about the season lives
// in the code: the offers, the selling notes and the page's own address are
// rows in app_settings, which has no public policy and is read here with the
// service role key.
export const CONTENT_KEY = 'wave_2027';
export const RESULTS_KEY = 'wave_2027_results';

export const EMPTY_RESULTS = { as_of: '', advisors: [], participant: { name: '', count: '' }, trips: [] };

export async function loadWave() {
  const { data, error } = await supabaseAdmin
    .from('app_settings').select('key, value').in('key', [CONTENT_KEY, RESULTS_KEY]);
  if (error) console.error('[wave]', error.message);
  const find = key => (data || []).find(r => r.key === key)?.value;
  return {
    content: find(CONTENT_KEY) || null,
    results: { ...EMPTY_RESULTS, ...find(RESULTS_KEY) }
  };
}

// The address is the only thing between the page and a stranger, so a missing
// or short key means no page at all, never an open one.
export function keyMatches(submitted, content) {
  const expected = content?.path_key;
  if (typeof expected !== 'string' || expected.length < 12) return false;
  const digest = v => crypto.createHash('sha256').update(String(v)).digest();
  return crypto.timingSafeEqual(digest(submitted), digest(expected));
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function monthDay(iso) {
  const [, m, d] = String(iso).split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

export function dateRange(start, end) {
  if (start && end) return `${monthDay(start)} to ${monthDay(end)}`;
  if (end) return `Through ${monthDay(end)}`;
  return start ? `From ${monthDay(start)}` : '';
}

export function offerStatus({ start, end, pending } = {}, today = todayInPacific()) {
  if (pending) return { tone: 'wait', text: 'Coming soon' };
  if (end && end < today) return { tone: 'over', text: 'Ended' };
  if (start && start > today) return { tone: 'wait', text: `Opens ${monthDay(start)}` };
  return start || end ? { tone: 'open', text: 'Open now' } : null;
}

// A session counts as finished 75 minutes after it starts.
export function sessionParts(at, now = Date.now()) {
  const when = new Date(at);
  const fmt = options => new Intl.DateTimeFormat('en-US', { timeZone: MVT_TIME_ZONE, ...options }).format(when);
  return {
    day: fmt({ weekday: 'long' }),
    date: fmt({ month: 'long', day: 'numeric' }),
    time: `${fmt({ hour: 'numeric', minute: '2-digit' })} PT`,
    over: now > when.getTime() + 75 * 60 * 1000
  };
}
