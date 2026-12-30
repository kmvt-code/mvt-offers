import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabase';
import { isAuthed } from '../../../../lib/auth';
import { CONTENT_KEY, RESULTS_KEY } from '../../../../lib/wave';

const bad = (error, status = 400) => NextResponse.json({ error }, { status });
const text = (v, max = 300) => String(v ?? '').trim().slice(0, max);
const lines = v => (Array.isArray(v) ? v : []).map(l => text(l, 600)).filter(Boolean).slice(0, 12);

// '' for no date, null for something that is not a real calendar day.
function day(v) {
  const s = text(v);
  if (!s) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s ? s : null;
}

function save(key, value) {
  return supabaseAdmin.from('app_settings')
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
}

function cleanOffer(input = {}, name) {
  const start = day(input.start);
  const end = day(input.end);
  if (start === null || end === null) return { error: `Check the dates on the ${name}.` };
  if (start && end && end < start) return { error: `The ${name} ends before it starts.` };
  return { offer: { start, end, pending: input.pending === true, details: lines(input.details) } };
}

export async function POST(req) {
  if (!isAuthed()) return bad('Unauthorized', 401);
  const body = await req.json().catch(() => ({}));

  if (body.action === 'results') {
    const r = body.results || {};
    const as_of = day(r.as_of);
    if (!as_of) return bad('Add the date of this update.');
    const count = v => text(v, 12);
    const value = {
      as_of,
      advisors: (r.advisors || []).slice(0, 5).map(a => ({ name: text(a.name, 80), count: count(a.count) })).filter(a => a.name),
      participant: { name: text(r.participant?.name, 80), count: count(r.participant?.count) },
      trips: (r.trips || []).slice(0, 5).map(t => ({ trip: text(t.trip, 140), note: text(t.note, 140) })).filter(t => t.trip)
    };
    const { error } = await save(RESULTS_KEY, value);
    return error ? bad(error.message, 500) : NextResponse.json({ ok: true });
  }

  if (body.action === 'offer') {
    const { data, error: readError } = await supabaseAdmin
      .from('app_settings').select('value').eq('key', CONTENT_KEY).maybeSingle();
    if (readError) return bad(readError.message, 500);
    const content = data?.value;
    const partner = content?.partners?.find(p => p.slug === body.slug);
    if (!partner) return bad('That partner is not on the Wave page.', 404);

    const headline = text(body.exclusive?.headline, 120);
    if (!headline) return bad('The MVT exclusive needs a headline.');
    const mvt = cleanOffer(body.exclusive, 'MVT exclusive');
    if (mvt.error) return bad(mvt.error);
    const wave = cleanOffer(body.wave, 'public Wave offer');
    if (wave.error) return bad(wave.error);

    // Only the offer changes. The address, webinars and selling notes stay.
    partner.exclusive = { ...partner.exclusive, ...mvt.offer, headline, claim: text(body.exclusive.claim, 600) };
    partner.wave = { ...partner.wave, ...wave.offer };
    partner.covert = body.covert === true;
    const { error } = await save(CONTENT_KEY, content);
    return error ? bad(error.message, 500) : NextResponse.json({ ok: true });
  }

  return bad('Unknown action');
}
