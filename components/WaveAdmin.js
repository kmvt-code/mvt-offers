'use client';

import { useState } from 'react';

const five = (rows, blank) => Array.from({ length: 5 }, (_, i) => ({ ...blank, ...(rows?.[i] || {}) }));
const offerForm = p => ({
  covert: !!p.covert,
  exclusive: { headline: '', start: '', end: '', claim: '', ...p.exclusive, pending: !!p.exclusive.pending, details: (p.exclusive.details || []).join('\n') },
  wave: { start: '', end: '', ...p.wave, pending: !!p.wave.pending, details: (p.wave.details || []).join('\n') }
});

function Field({ label, full, children }) {
  return <div className={full ? 'full' : undefined}><label>{label}{children}</label></div>;
}

const card = { marginTop: 28 };
const h2 = { fontFamily: "'DM Serif Display', serif", fontWeight: 400, fontSize: 24, color: 'var(--navy)' };
const h3 = { ...h2, fontSize: 18, margin: '20px 0 10px' };
const hint = { fontSize: 14, color: 'var(--text-muted)', margin: '4px 0 0' };
const input = { marginTop: 4, textTransform: 'none', letterSpacing: 0, color: 'var(--text)' };
const check = { display: 'flex', alignItems: 'center', gap: 8, textTransform: 'none', letterSpacing: 0, fontSize: 14, color: 'var(--text)' };

export default function WaveAdmin({ path, partners: initialPartners, results: initial }) {
  const [partners, setPartners] = useState(initialPartners);
  const [results, setResults] = useState({
    as_of: initial.as_of || '',
    advisors: five(initial.advisors, { name: '', count: '' }),
    participant: { name: '', count: '', ...initial.participant },
    trips: five(initial.trips, { trip: '', note: '' })
  });
  const [slug, setSlug] = useState(initialPartners[0]?.slug || '');
  const [offer, setOffer] = useState(() => offerForm(initialPartners[0]));
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState({ where: '', text: '', error: false });

  async function send(where, payload, done) {
    setBusy(where);
    setMessage({ where: '', text: '', error: false });
    try {
      const res = await fetch('/api/admin/wave', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'That did not save. Try again.');
      done?.();
      setMessage({ where, text: 'Saved. The page shows it now.', error: false });
    } catch (e) {
      setMessage({ where, text: e.message, error: true });
    }
    setBusy('');
  }

  const setRow = (list, i, key) => e => setResults(r => ({
    ...r, [list]: r[list].map((row, n) => (n === i ? { ...row, [key]: e.target.value } : row))
  }));
  const setStar = key => e => setResults(r => ({ ...r, participant: { ...r.participant, [key]: e.target.value } }));
  const setPart = (part, key) => e => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setOffer(o => ({ ...o, [part]: { ...o[part], [key]: value } }));
  };

  function pick(e) {
    const next = partners.find(p => p.slug === e.target.value);
    setSlug(next.slug);
    setOffer(offerForm(next));
    setMessage({ where: '', text: '', error: false });
  }

  function saveOffer() {
    const split = part => ({ ...part, details: part.details.split('\n').map(l => l.trim()).filter(Boolean) });
    const exclusive = split(offer.exclusive);
    const wave = split(offer.wave);
    const covert = offer.covert;
    send('offer', { action: 'offer', slug, exclusive, wave, covert }, () => {
      setPartners(list => list.map(p => (p.slug === slug ? { ...p, exclusive, wave, covert } : p)));
    });
  }

  const note = where => message.where === where && (
    <span role="status" style={{ fontSize: 14, color: message.error ? 'var(--danger)' : 'var(--success)' }}>{message.text}</span>
  );
  const actions = { display: 'flex', gap: 14, alignItems: 'center', marginTop: 18 };

  return (
    <>
      <h1 style={{ ...h2, fontSize: 30 }}>Wave Season</h1>
      <p style={hint}>
        The page is unlisted and has no password, so anyone with the link can open it:{' '}
        <a href={path} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline', color: 'var(--navy)' }}>{path}</a>
      </p>

      <section className="edit-form" style={card}>
        <h2 style={h2}>Season results</h2>
        <p style={hint}>Update every Monday and Friday, and change the date below each time. Leave a row empty to hide it.</p>
        <div className="edit-form-grid" style={{ marginTop: 16 }}>
          <Field label="Date of this update"><input style={input} type="date" value={results.as_of} onChange={e => setResults(r => ({ ...r, as_of: e.target.value }))} /></Field>
        </div>
        <h3 style={h3}>Top five by bookings submitted</h3>
        <div className="edit-form-grid">
          {results.advisors.map((a, i) => [
            <Field key={`n${i}`} label={`Advisor ${i + 1}`}><input style={input} value={a.name} onChange={setRow('advisors', i, 'name')} /></Field>,
            <Field key={`c${i}`} label="Bookings"><input style={input} inputMode="numeric" value={a.count} onChange={setRow('advisors', i, 'count')} /></Field>
          ])}
        </div>
        <h3 style={h3}>Top webinar participant</h3>
        <div className="edit-form-grid">
          <Field label="Advisor"><input style={input} value={results.participant.name} onChange={setStar('name')} /></Field>
          <Field label="Sessions attended live"><input style={input} inputMode="numeric" value={results.participant.count} onChange={setStar('count')} /></Field>
        </div>
        <h3 style={h3}>What clients are booking</h3>
        <div className="edit-form-grid">
          {results.trips.map((t, i) => [
            <Field key={`t${i}`} label={`Itinerary ${i + 1}`}><input style={input} value={t.trip} onChange={setRow('trips', i, 'trip')} /></Field>,
            <Field key={`o${i}`} label="Note, if you want one"><input style={input} value={t.note} onChange={setRow('trips', i, 'note')} /></Field>
          ])}
        </div>
        <div style={actions}>
          <button type="button" className="btn btn-primary" disabled={!!busy} onClick={() => send('results', { action: 'results', results })}>{busy === 'results' ? 'Saving' : 'Save results'}</button>
          {note('results')}
        </div>
      </section>

      <section className="edit-form" style={card}>
        <h2 style={h2}>Partner offers</h2>
        <p style={hint}>Put each detail on its own line.</p>
        <div className="edit-form-grid" style={{ marginTop: 16 }}>
          <Field label="Partner"><select style={input} value={slug} onChange={pick}>{partners.map(p => <option key={p.slug} value={p.slug}>{p.name}</option>)}</select></Field>
          <label className="full" style={check}><input type="checkbox" style={{ width: 'auto' }} checked={offer.covert} onChange={e => setOffer({ ...offer, covert: e.target.checked })} /> Show the Covert fares tag on this partner. Never enter covert fares on this page.</label>
        </div>

        <h3 style={h3}>MVT exclusive</h3>
        <div className="edit-form-grid">
          <Field full label="Headline"><input style={input} value={offer.exclusive.headline} onChange={setPart('exclusive', 'headline')} /></Field>
          <Field label="Starts"><input style={input} type="date" value={offer.exclusive.start} onChange={setPart('exclusive', 'start')} /></Field>
          <Field label="Ends"><input style={input} type="date" value={offer.exclusive.end} onChange={setPart('exclusive', 'end')} /></Field>
          <Field full label="Details"><textarea style={input} rows={5} value={offer.exclusive.details} onChange={setPart('exclusive', 'details')} /></Field>
          <Field full label="How to claim"><input style={input} value={offer.exclusive.claim} onChange={setPart('exclusive', 'claim')} /></Field>
          <label className="full" style={check}><input type="checkbox" style={{ width: 'auto' }} checked={offer.exclusive.pending} onChange={setPart('exclusive', 'pending')} /> Still waiting on this offer (shows Coming soon)</label>
        </div>

        <h3 style={h3}>Public Wave offer</h3>
        <div className="edit-form-grid">
          <Field label="Starts"><input style={input} type="date" value={offer.wave.start} onChange={setPart('wave', 'start')} /></Field>
          <Field label="Ends"><input style={input} type="date" value={offer.wave.end} onChange={setPart('wave', 'end')} /></Field>
          <Field full label="Details"><textarea style={input} rows={5} value={offer.wave.details} onChange={setPart('wave', 'details')} /></Field>
          <label className="full" style={check}><input type="checkbox" style={{ width: 'auto' }} checked={offer.wave.pending} onChange={setPart('wave', 'pending')} /> Still waiting on this offer (shows Coming soon)</label>
        </div>
        <div style={actions}>
          <button type="button" className="btn btn-primary" disabled={!!busy} onClick={saveOffer}>{busy === 'offer' ? 'Saving' : 'Save offer'}</button>
          {note('offer')}
        </div>
      </section>
    </>
  );
}
