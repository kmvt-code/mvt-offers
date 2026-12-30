'use client';

import { useState } from 'react';
import { formatDate, todayInPacific } from '../lib/dates';

const FIELDS = [
  { key: 'vendor', label: 'Vendor' },
  { key: 'supplier_type', label: 'Supplier Type', options: ['Cruise', 'River Cruise', 'Tour', 'Hotel', 'Air', 'Wholesaler', 'Package', 'Train'] },
  { key: 'audience', label: 'Audience', options: ['Client', 'Advisor', 'Client and Advisor'] },
  { key: 'offer_start_date', label: 'Offer Start Date', type: 'date' },
  { key: 'offer_end_date', label: 'Offer End Date', type: 'date' },
  { key: 'travel_start_window', label: 'Travel Start Window' },
  { key: 'travel_end_window', label: 'Travel End Window' },
  { key: 'book_through', label: 'Book Through' },
  { key: 'voyage_list', label: 'Voyage List' },
  { key: 'offer_details', label: 'Offer Details' },
  { key: 'client_facing_content', label: 'Client Facing Content' },
  { key: 'contact', label: 'Contact' },
  { key: 'tags', label: 'Tags (comma-separated)', full: true, hint: 'e.g. Caribbean, Family-friendly, Last Minute' },
  { key: 'offer_overview', label: 'Offer Overview', multiline: true, full: true },
  { key: 'full_details', label: 'Full Details', multiline: true, full: true }
];

export default function AdminDashboard({ announcement, pending, published, liveTotal, scheduledTotal, expiredTotal, offersById, vendors, query, publishedShown, publishedTotal, publishedLimit, settings, activity = [], updates = [], recent = [] }) {
  const [tab, setTab] = useState('pending');
  const [term, setTerm] = useState(query || '');
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState(new Set());

  function toggleSelect(id) {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function clearSelection() { setSelected(new Set()); }

  async function action(id, status) {
    const res = await fetch('/api/admin/offers/update', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status })
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      window.alert(body.error || 'That did not save. Nothing has been changed.');
      return;
    }
    window.location.reload();
  }

  async function moveToNews(id) {
    const res = await fetch('/api/admin/offers/bulk', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: [id], action: 'to_news' })
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      window.alert(body.error || 'That did not move. Nothing has been changed.');
      return;
    }
    window.location.reload();
  }

  async function resolveDuplicate(id, action) {
    const res = await fetch('/api/admin/offers/duplicate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action })
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      window.alert(body.error || 'That did not save. Nothing has been changed.');
      return;
    }
    window.location.reload();
  }

  async function togglePin(id, currentPinned) {
    await fetch('/api/admin/offers/update', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, fields: { pinned: !currentPinned } })
    });
    window.location.reload();
  }

  async function publishWithContact(id, contact) {
    const res = await fetch('/api/admin/offers/update', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: 'published', fields: { contact } })
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      window.alert(body.error || 'That did not save. Nothing has been changed.');
      return;
    }
    window.location.reload();
  }

  async function bulkAction(actionName) {
    const ids = Array.from(selected);
    if (!ids.length) return;
    const res = await fetch('/api/admin/offers/bulk', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids, action: actionName })
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      window.alert(body.error || 'That did not save. Nothing has been changed.');
      return;
    }
    // Publishing in bulk can leave some behind, for a missing end date or
    // because the offer looks like one already in the library. Say which,
    // rather than reloading and letting them quietly stay in the list.
    if (body.skipped && body.skipped.length) {
      const lines = body.skipped.map(s => `\u00b7 ${s.vendor || 'Unnamed offer'} \u2014 ${s.reason}`).join('\n');
      window.alert(
        `${body.count} published. ${body.skipped.length} left in Pending Review:\n\n${lines}\n\n` +
        'Open each one to merge it, keep it as a separate offer, or discard it.'
      );
    }
    window.location.reload();
  }

  function runSearch(e) {
    if (e) e.preventDefault();
    const next = term.trim();
    window.location.href = next ? `/admin?q=${encodeURIComponent(next)}` : '/admin';
  }

  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    window.location.href = '/admin/login';
  }

  if (creating) {
    return <CreateForm onCancel={() => setCreating(false)} onSaved={() => window.location.reload()} />;
  }
  if (editing) {
    return <EditForm offer={editing} onCancel={() => setEditing(null)} onSaved={() => window.location.reload()} />;
  }

  const showBulk = selected.size > 0;
  const isPublishedTab = tab === 'live' || tab === 'scheduled' || tab === 'expired';

  // Pacific date, matching the public RLS policy on public.offers.
  const today = todayInPacific();
  const isExpired = o => o.offer_end_date && o.offer_end_date < today;
  const isScheduled = o => o.offer_start_date && o.offer_start_date > today;

  const liveRows = published.filter(o => !isExpired(o) && !isScheduled(o));
  const scheduledRows = published.filter(isScheduled);
  const expiredRows = published.filter(isExpired);

  const publishedTabs = {
    live: { rows: liveRows, total: liveTotal, empty: 'No offers are live right now.' },
    scheduled: { rows: scheduledRows, total: scheduledTotal, empty: 'Nothing is scheduled to go live later.' },
    expired: { rows: expiredRows, total: expiredTotal, empty: 'No published offers have expired.' }
  };

  return (
    <>
      <div className="admin-bar">
        <div className="container admin-bar-inner">
          <a href="/admin" style={{ fontFamily: "'DM Serif Display', serif", fontSize: 18 }}>MVT Admin</a>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <a href="/admin/wave" style={{ fontSize: 13 }}>Wave Season</a>
            <a href="/" style={{ fontSize: 13 }}>View site →</a>
            <button onClick={logout} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.2)', color: 'white', padding: '6px 12px', borderRadius: 6, fontSize: 12, cursor: 'pointer' }}>Sign out</button>
          </div>
        </div>
      </div>

      <main className="container" style={{ paddingBottom: 60 }}>
        <AnnouncementPanel announcement={announcement} />

        <div className="admin-tabs">
          <span className={`admin-tab ${tab === 'pending' ? 'active' : ''}`} onClick={() => { setTab('pending'); clearSelection(); }}>
            Pending Review ({pending.length})
          </span>
          <span className={`admin-tab ${tab === 'live' ? 'active' : ''}`} onClick={() => { setTab('live'); clearSelection(); }}>
            Live ({liveTotal ?? liveRows.length})
          </span>
          <span className={`admin-tab ${tab === 'scheduled' ? 'active' : ''}`} onClick={() => { setTab('scheduled'); clearSelection(); }}>
            Scheduled ({scheduledTotal ?? scheduledRows.length})
          </span>
          <span className={`admin-tab ${tab === 'expired' ? 'active' : ''}`} onClick={() => { setTab('expired'); clearSelection(); }}>
            Expired ({expiredTotal ?? expiredRows.length})
          </span>
          <span className={`admin-tab ${tab === 'vendors' ? 'active' : ''}`} onClick={() => { setTab('vendors'); clearSelection(); }}>
            Vendor Contacts ({vendors.length})
          </span>
          <span className={`admin-tab ${tab === 'news' ? 'active' : ''}`} onClick={() => { setTab('news'); clearSelection(); }}>
            News ({updates.filter(u => u.status === 'published').length})
          </span>
          <span className={`admin-tab ${tab === 'activity' ? 'active' : ''}`} onClick={() => { setTab('activity'); clearSelection(); }}>
            Activity
          </span>
          <span className={`admin-tab ${tab === 'settings' ? 'active' : ''}`} onClick={() => { setTab('settings'); clearSelection(); }}>
            Settings
          </span>
          <form onSubmit={runSearch} style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center' }}>
            <input
              value={term}
              onChange={e => setTerm(e.target.value)}
              placeholder="Search offers"
              aria-label="Search offers"
              style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border)', fontSize: 13, width: 200 }}
            />
            <button type="submit" className="btn btn-edit">Search</button>
            {query && <button type="button" className="btn btn-edit" onClick={() => { setTerm(''); window.location.href = '/admin'; }}>Clear</button>}
          </form>
          <button className="btn btn-primary" onClick={() => setCreating(true)}>+ New offer</button>
        </div>

        {query && (
          <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '0 0 14px' }}>
            Showing offers matching <strong>{query}</strong>. Every tab and count above is filtered to the search.
          </p>
        )}

        {!query && publishedTotal != null && publishedShown != null && publishedTotal > publishedShown && (
          <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '0 0 14px' }}>
            The published tabs list the {publishedShown} most recent of {publishedTotal}. Search to reach the rest.
          </p>
        )}

        {query && publishedLimit != null && publishedShown === publishedLimit && (
          <p style={{ fontSize: 13, color: 'var(--danger)', margin: '0 0 14px' }}>
            This search filled the {publishedLimit} row limit, so there may be more matches than are shown. Narrow the term.
          </p>
        )}

        {showBulk && (
          <div className="bulk-bar">
            <span><strong>{selected.size}</strong> selected</span>
            {tab === 'pending' && <button className="btn btn-approve" onClick={() => bulkAction('publish')}>Publish all</button>}
            {tab === 'pending' && <button className="btn btn-primary" onClick={() => bulkAction('merge')}>Merge all into matches</button>}
            {tab === 'pending' && <button className="btn btn-edit" onClick={() => bulkAction('to_news')}>Move all to News</button>}
            {isPublishedTab && (
              <>
                <button className="btn btn-edit" onClick={() => bulkAction('pin')}>Pin all</button>
                <button className="btn btn-edit" onClick={() => bulkAction('unpin')}>Unpin all</button>
              </>
            )}
            <button className="btn btn-reject" onClick={() => bulkAction('reject')}>
              {tab === 'pending' ? 'Reject all' : 'Unpublish all'}
            </button>
            <button className="btn btn-edit" style={{ marginLeft: 'auto' }} onClick={clearSelection}>Clear</button>
          </div>
        )}

        {tab === 'pending' && <PendingTab pending={pending} action={action} setEditing={setEditing} publishWithContact={publishWithContact} resolveDuplicate={resolveDuplicate} moveToNews={moveToNews} offersById={offersById} selected={selected} toggleSelect={toggleSelect} />}
        {isPublishedTab && <PublishedTab published={publishedTabs[tab].rows} emptyMessage={publishedTabs[tab].empty} action={action} setEditing={setEditing} togglePin={togglePin} selected={selected} toggleSelect={toggleSelect} />}
        {tab === 'vendors' && <VendorsTab vendors={vendors} />}
        {tab === 'news' && <NewsTab updates={updates} />}
        {tab === 'activity' && <ActivityTab activity={activity} offersById={offersById} />}
        {tab === 'settings' && <SettingsTab settings={settings} recent={recent} />}
      </main>
    </>
  );
}

function PendingTab({ pending, action, setEditing, publishWithContact, resolveDuplicate, moveToNews, offersById, selected, toggleSelect }) {
  if (pending.length === 0) return <div className="empty">No offers awaiting review.</div>;
  return pending.map(o => (
    <div key={o.id} className="review-card">
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <input type="checkbox" checked={selected.has(o.id)} onChange={() => toggleSelect(o.id)} style={{ marginTop: 4, cursor: 'pointer' }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="review-card-meta">
            <span>From: {o.sender_email || 'unknown sender'}</span>
            <span>•</span>
            <span>{o.source === 'partner' ? 'Partner submission' : 'Internal'}</span>
            <span>•</span>
            <span>{new Date(o.created_at).toLocaleDateString()}</span>
          </div>
          <div className="review-card-vendor">{o.vendor || 'Unnamed offer'}</div>
          <div className="offer-tags">
            {o.supplier_type && <span className="tag tag-type">{o.supplier_type}</span>}
            {o.audience && <span className="tag tag-audience">{o.audience}</span>}
            {o.offer_start_date && <span className="tag tag-date">From {fmt(o.offer_start_date)}</span>}
            {o.offer_end_date && <span className="tag tag-date">Through {fmt(o.offer_end_date)}</span>}
            {o.end_date_source && <span className="tag tag-date">{END_SOURCE_LABEL[o.end_date_source] || o.end_date_source}</span>}
            {o.confidence != null && <span className="tag tag-custom">Confidence {o.confidence}%</span>}
            {o.tags?.map(t => <span key={t} className="tag tag-custom">#{t}</span>)}
          </div>
          {o.offer_overview && <p style={{ fontSize: 14, color: 'var(--text-muted)', margin: '12px 0', lineHeight: 1.5 }}>{o.offer_overview}</p>}

          {o.review_reasons?.length > 0 && (
            <div className="missing-list">
              <strong>Held because:</strong> {o.review_reasons.join('; ')}
            </div>
          )}

          {(o.evidence?.benefit_quote || o.evidence?.date_quote) && (
            <div className="evidence-box">
              {o.evidence.benefit_quote && <div><span className="evidence-label">Benefit, from the email:</span> &ldquo;{o.evidence.benefit_quote}&rdquo;</div>}
              {o.evidence.date_quote && <div><span className="evidence-label">Date, from the email:</span> &ldquo;{o.evidence.date_quote}&rdquo;</div>}
            </div>
          )}

          {o.missing_fields?.length > 0 && (
            <div className="missing-list">
              <strong>Missing required fields:</strong> {o.missing_fields.join(', ')}
            </div>
          )}

          {o.duplicate_match && (
            <DuplicateBox offer={o} existing={o.duplicate_of ? offersById?.[o.duplicate_of] : null} resolveDuplicate={resolveDuplicate} />
          )}

          {o.contact_conflict && (
            <div className="conflict-box">
              <div className="conflict-title">Contact mismatch — pick one</div>
              <div className="conflict-options">
                <button className="conflict-option" onClick={() => publishWithContact(o.id, o.contact_conflict.ai_found)}>
                  <div className="conflict-option-label">From this email</div>
                  <div className="conflict-option-value">{o.contact_conflict.ai_found}</div>
                </button>
                <button className="conflict-option" onClick={() => publishWithContact(o.id, o.contact_conflict.on_file)}>
                  <div className="conflict-option-label">On file for {o.vendor}</div>
                  <div className="conflict-option-value">{o.contact_conflict.on_file}</div>
                </button>
              </div>
            </div>
          )}

          <div className="review-actions">
            {!o.contact_conflict && o.vendor && o.offer_overview && (
              <button className="btn btn-approve" onClick={() => action(o.id, 'published')}>Approve & Publish</button>
            )}
            <button className="btn btn-edit" onClick={() => setEditing(o)}>Edit & Approve</button>
            <button className="btn btn-edit" onClick={() => moveToNews(o.id)}>Move to News</button>
            <button className="btn btn-reject" onClick={() => action(o.id, 'rejected')}>Reject</button>
          </div>
        </div>
      </div>
    </div>
  ));
}

function DuplicateBox({ offer, existing, resolveDuplicate }) {
  const match = offer.duplicate_match || {};
  const sameEmail = !!match.same_email;
  const percent = Math.round((match.score || 0) * 100);

  return (
    <div className="dup-box">
      <div className="dup-title">
        Looks like an offer you already have
        <span className="dup-score">{percent}% match</span>
      </div>

      <div className="dup-why">
        {(match.signals || []).join(' · ')}
        {sameEmail && ' · both came in the same email'}
      </div>

      {existing ? (
        <div className="dup-compare">
          <div className="dup-side">
            <div className="dup-side-label">Already in the library</div>
            <div className="dup-side-vendor">{existing.vendor || 'Unnamed offer'}</div>
            <div className="dup-side-dates">
              {existing.offer_end_date ? `Through ${fmt(existing.offer_end_date)}` : 'No end date'}
            </div>
            <p className="dup-side-text">{existing.offer_overview || 'No overview'}</p>
          </div>
          <div className="dup-side dup-side-new">
            <div className="dup-side-label">Just arrived</div>
            <div className="dup-side-vendor">{offer.vendor || 'Unnamed offer'}</div>
            <div className="dup-side-dates">
              {offer.offer_end_date ? `Through ${fmt(offer.offer_end_date)}` : 'No end date'}
            </div>
            <p className="dup-side-text">{offer.offer_overview || 'No overview'}</p>
          </div>
        </div>
      ) : (
        <div className="dup-why" style={{ marginTop: 8 }}>
          {sameEmail
            ? 'The offer it matches arrived in the same email and is also waiting below.'
            : 'The offer it matches is no longer in the library.'}
        </div>
      )}

      <div className="dup-actions">
        {existing && (
          <button className="btn btn-approve" onClick={() => resolveDuplicate(offer.id, 'merge')}>
            Merge into existing
          </button>
        )}
        <button className="btn btn-primary" onClick={() => resolveDuplicate(offer.id, 'keep')}>
          Keep both, publish this
        </button>
        <button className="btn btn-reject" onClick={() => resolveDuplicate(offer.id, 'discard')}>
          Discard, already have it
        </button>
      </div>
      {existing && (
        <div className="dup-note">
          Merging updates the existing offer with these details and keeps its link, its date added, and whether it is pinned. Attachments and tags from both are kept.
        </div>
      )}
    </div>
  );
}

function PublishedTab({ published, emptyMessage, action, setEditing, togglePin, selected, toggleSelect }) {
  if (published.length === 0) return <div className="empty">{emptyMessage}</div>;
  const today = todayInPacific();
  return published.map(o => {
    const notYetVisible = o.offer_start_date && o.offer_start_date > today;
    return (
      <div key={o.id} className="review-card">
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <input type="checkbox" checked={selected.has(o.id)} onChange={() => toggleSelect(o.id)} style={{ marginTop: 4, cursor: 'pointer' }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="review-card-vendor">
              {o.pinned && <span style={{ marginRight: 8 }}>📌</span>}
              {o.vendor || 'Unnamed offer'}
              {notYetVisible && <span className="tag tag-pending" style={{ marginLeft: 10, fontSize: 11 }}>Scheduled • visible {fmt(o.offer_start_date)}</span>}
            </div>
            <div className="offer-tags">
              {o.supplier_type && <span className="tag tag-type">{o.supplier_type}</span>}
              {o.audience && <span className="tag tag-audience">{o.audience}</span>}
              {o.offer_start_date && <span className="tag tag-date">From {fmt(o.offer_start_date)}</span>}
              {o.offer_end_date && <span className="tag tag-date">Through {fmt(o.offer_end_date)}</span>}
              {o.tags?.map(t => <span key={t} className="tag tag-custom">#{t}</span>)}
            </div>
            {o.offer_overview && <p style={{ fontSize: 14, color: 'var(--text-muted)', margin: '12px 0' }}>{o.offer_overview}</p>}
            <div className="review-actions">
              <button className="btn btn-edit" onClick={() => togglePin(o.id, o.pinned)}>{o.pinned ? '📌 Unpin' : '📌 Pin'}</button>
              <button className="btn btn-edit" onClick={() => setEditing(o)}>Edit</button>
              <button className="btn btn-reject" onClick={() => action(o.id, 'rejected')}>Unpublish</button>
            </div>
          </div>
        </div>
      </div>
    );
  });
}

function VendorsTab({ vendors }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [editingKey, setEditingKey] = useState(null);
  const [editValue, setEditValue] = useState('');

  async function save(vendor_display, contactValue) {
    await fetch('/api/admin/vendors', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'upsert', vendor_display, contact: contactValue })
    });
    window.location.reload();
  }

  async function remove(vendor_normalized) {
    if (!confirm('Remove this vendor contact from memory?')) return;
    await fetch('/api/admin/vendors', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', vendor_normalized })
    });
    window.location.reload();
  }

  return (
    <>
      <p style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 18, lineHeight: 1.5 }}>
        Saved contacts for each vendor. When an email arrives without a contact, the saved one is used.
      </p>
      {!adding && <button className="btn btn-primary" style={{ marginBottom: 18 }} onClick={() => setAdding(true)}>+ Add vendor contact</button>}
      {adding && (
        <div className="vendor-add">
          <input placeholder="Vendor name (e.g. AmaWaterways)" value={name} onChange={e => setName(e.target.value)} />
          <input placeholder="Contact (e.g. Jane Smith, jane@amawaterways.com)" value={contact} onChange={e => setContact(e.target.value)} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-approve" onClick={() => save(name, contact)} disabled={!name || !contact}>Save</button>
            <button className="btn btn-edit" onClick={() => { setAdding(false); setName(''); setContact(''); }}>Cancel</button>
          </div>
        </div>
      )}
      {vendors.length === 0 && !adding ? (
        <div className="empty">No vendor contacts saved yet.</div>
      ) : (
        <div className="vendor-list">
          {vendors.map(v => (
            <div key={v.id} className="vendor-row">
              <div className="vendor-row-name">{v.vendor_display}</div>
              {editingKey === v.vendor_normalized ? (
                <>
                  <input className="vendor-row-edit" value={editValue} onChange={e => setEditValue(e.target.value)} />
                  <button className="btn btn-approve" onClick={() => save(v.vendor_display, editValue)}>Save</button>
                  <button className="btn btn-edit" onClick={() => setEditingKey(null)}>Cancel</button>
                </>
              ) : (
                <>
                  <div className="vendor-row-contact">{v.contact}</div>
                  <button className="btn btn-edit" onClick={() => { setEditingKey(v.vendor_normalized); setEditValue(v.contact); }}>Edit</button>
                  <button className="btn btn-reject" onClick={() => remove(v.vendor_normalized)}>Remove</button>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

const END_SOURCE_LABEL = {
  booking_deadline: 'Book by date',
  travel_end: 'End = last travel date',
  estimated: 'End date estimated',
  manual: 'End date set by hand'
};

function fmt(d) {
  return formatDate(d);
}

function EditForm({ offer, onCancel, onSaved }) {
  const initialTags = Array.isArray(offer.tags) ? offer.tags.join(', ') : '';
  const [data, setData] = useState({ ...offer, tags: initialTags });
  const [attachments, setAttachments] = useState(offer.attachment_urls || []);
  const [newUrl, setNewUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [endDateError, setEndDateError] = useState('');

  function set(k, v) { setData(d => ({ ...d, [k]: v })); }

  function addAttachment() {
    const u = newUrl.trim();
    if (!u) return;
    setAttachments(prev => [...prev, u]);
    setNewUrl('');
  }
  function removeAttachment(idx) {
    setAttachments(prev => prev.filter((_, i) => i !== idx));
  }

  async function save(publish) {
    if (publish && !data.offer_end_date) { setEndDateError('Offer end date is required to publish this offer.'); return; }
    setEndDateError('');
    setSaving(true);
    const fields = { ...data, attachment_urls: attachments };
    const res = await fetch('/api/admin/offers/update', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: offer.id, fields, ...(publish ? { status: 'published' } : {}) })
    });
    if (!res.ok) { const err = await res.json().catch(() => ({})); setEndDateError(err.error || 'Something went wrong while saving.'); setSaving(false); return; }
    onSaved();
  }

  return (
    <main className="container" style={{ paddingTop: 24, paddingBottom: 60 }}>
      <button className="btn btn-edit" onClick={onCancel} style={{ marginBottom: 14 }}>← Cancel</button>
      <div className="edit-form">
        <h2 style={{ fontFamily: "'DM Serif Display', serif", fontSize: 22, color: 'var(--navy)', marginBottom: 18 }}>Edit offer</h2>

        <div style={{ marginBottom: 18, display: 'flex', gap: 14, alignItems: 'center', padding: 12, background: 'var(--cream)', borderRadius: 8 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 14 }}>
            <input type="checkbox" checked={!!data.pinned} onChange={e => set('pinned', e.target.checked)} />
            📌 Pin to top of public site
          </label>
        </div>

        <div className="edit-form-grid">
          {FIELDS.map(f => (
            <div key={f.key} className={f.full ? 'full' : ''}>
              <label>{f.label}</label>
              {f.options ? (
                <select value={data[f.key] || ''} onChange={e => set(f.key, e.target.value)}>
                  <option value="">—</option>
                  {f.options.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : f.multiline ? (
                <textarea value={data[f.key] || ''} onChange={e => set(f.key, e.target.value)} />
              ) : (
                <input type={f.type || 'text'} value={data[f.key] || ''} onChange={e => set(f.key, e.target.value)} placeholder={f.hint || ''} />
              )}
              {f.hint && <div className="form-hint">{f.hint}</div>}
               {f.key === 'offer_end_date' && endDateError && <div className="form-error" style={{ color: '#b42318', fontSize: 12, marginTop: 4 }}>{endDateError}</div>}
            </div>
          ))}
        </div>

        <div style={{ marginTop: 20, paddingTop: 20, borderTop: '1px solid var(--cream-dark)' }}>
          <label style={{ display: 'block', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)', marginBottom: 8 }}>Attachments</label>
          {attachments.length === 0 && <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>No attachments.</div>}
          {attachments.map((url, i) => (
            <div key={i} className="attachment-row">
              <a href={url} target="_blank" rel="noopener noreferrer" style={{ flex: 1, fontSize: 13, color: 'var(--navy)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>📎 {url}</a>
              <button className="btn btn-reject" onClick={() => removeAttachment(i)} type="button">Remove</button>
            </div>
          ))}
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <input type="text" value={newUrl} onChange={e => setNewUrl(e.target.value)} placeholder="Paste an attachment URL (e.g. from HubSpot Files)" style={{ flex: 1, padding: '8px 12px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 13, fontFamily: 'inherit', background: 'var(--cream)' }} />
            <button className="btn btn-edit" onClick={addAttachment} type="button">+ Add</button>
          </div>
        </div>

        <div className="review-actions" style={{ marginTop: 24 }}>
          {offer.status !== 'published' && <button className="btn btn-approve" onClick={() => save(true)} disabled={saving}>Save & Publish</button>}
          <button className="btn btn-primary" onClick={() => save(false)} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          <button className="btn btn-edit" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </main>
  );
}

function CreateForm({ onCancel, onSaved }) {
  const [data, setData] = useState({ pinned: false, tags: '' });
  const [attachments, setAttachments] = useState([]);
  const [newUrl, setNewUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [held, setHeld] = useState('');

  function set(k, v) { setData(d => ({ ...d, [k]: v })); }
  function addAttachment() { const u = newUrl.trim(); if (!u) return; setAttachments(p => [...p, u]); setNewUrl(''); }
  function removeAttachment(idx) { setAttachments(p => p.filter((_, i) => i !== idx)); }

  async function save(publish) {
    if (!data.vendor || !data.offer_overview) {
      setError('Vendor and Offer Overview are required.');
      return;
    }
    setError('');
    setSaving(true);
    const fields = { ...data, attachment_urls: attachments };
    const res = await fetch('/api/admin/offers/create', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields, publish })
    });
    const out = await res.json().catch(() => ({}));

    // Nothing was saved. Stay on the form so what was typed is not lost.
    if (!res.ok) {
      setError(out.error || 'Something went wrong while saving. The offer was not created.');
      setSaving(false);
      return;
    }

    // The offer exists now, but the route could not publish it and demoted it to
    // Pending Review. onSaved reloads the page, so this has to be read here or
    // it is never read at all. saving stays true, which keeps the save buttons
    // disabled so the same offer cannot be created twice.
    if (out.held) { setHeld(out.held); return; }

    onSaved();
  }

  return (
    <main className="container" style={{ paddingTop: 24, paddingBottom: 60 }}>
      <button className="btn btn-edit" onClick={onCancel} style={{ marginBottom: 14 }}>← Cancel</button>
      <div className="edit-form">
        <h2 style={{ fontFamily: "'DM Serif Display', serif", fontSize: 22, color: 'var(--navy)', marginBottom: 18 }}>Create new offer</h2>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 18 }}>Manually add an offer to the library. Vendor and Offer Overview are required.</p>

        <div style={{ marginBottom: 18, display: 'flex', gap: 14, alignItems: 'center', padding: 12, background: 'var(--cream)', borderRadius: 8 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 14 }}>
            <input type="checkbox" checked={!!data.pinned} onChange={e => set('pinned', e.target.checked)} />
            📌 Pin to top of public site
          </label>
        </div>

        <div className="edit-form-grid">
          {FIELDS.map(f => (
            <div key={f.key} className={f.full ? 'full' : ''}>
              <label>{f.label}{(f.key === 'vendor' || f.key === 'offer_overview') && <span style={{ color: 'var(--gold)' }}> *</span>}</label>
              {f.options ? (
                <select value={data[f.key] || ''} onChange={e => set(f.key, e.target.value)}>
                  <option value="">—</option>
                  {f.options.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : f.multiline ? (
                <textarea value={data[f.key] || ''} onChange={e => set(f.key, e.target.value)} />
              ) : (
                <input type={f.type || 'text'} value={data[f.key] || ''} onChange={e => set(f.key, e.target.value)} placeholder={f.hint || ''} />
              )}
              {f.hint && <div className="form-hint">{f.hint}</div>}
            </div>
          ))}
        </div>

        <div style={{ marginTop: 20, paddingTop: 20, borderTop: '1px solid var(--cream-dark)' }}>
          <label style={{ display: 'block', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)', marginBottom: 8 }}>Attachments</label>
          {attachments.map((url, i) => (
            <div key={i} className="attachment-row">
              <a href={url} target="_blank" rel="noopener noreferrer" style={{ flex: 1, fontSize: 13, color: 'var(--navy)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>📎 {url}</a>
              <button className="btn btn-reject" onClick={() => removeAttachment(i)} type="button">Remove</button>
            </div>
          ))}
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <input type="text" value={newUrl} onChange={e => setNewUrl(e.target.value)} placeholder="Paste an attachment URL" style={{ flex: 1, padding: '8px 12px', border: '1px solid var(--border)', borderRadius: 7, fontSize: 13, fontFamily: 'inherit', background: 'var(--cream)' }} />
            <button className="btn btn-edit" onClick={addAttachment} type="button">+ Add</button>
          </div>
        </div>

        {error && <div className="form-error" style={{ color: '#b42318', fontSize: 13, marginTop: 20 }}>{error}</div>}

        {held ? (
          <div style={{ marginTop: 24, padding: 14, background: 'var(--cream)', border: '1px solid var(--cream-dark)', borderRadius: 8 }}>
            <div style={{ fontSize: 14, marginBottom: 12 }}>{held}</div>
            <button className="btn btn-primary" onClick={onSaved}>Go to Pending Review</button>
          </div>
        ) : (
          <div className="review-actions" style={{ marginTop: 24 }}>
            <button className="btn btn-approve" onClick={() => save(true)} disabled={saving}>{saving ? 'Saving…' : 'Save & Publish'}</button>
            <button className="btn btn-primary" onClick={() => save(false)} disabled={saving}>Save as draft (pending)</button>
            <button className="btn btn-edit" onClick={onCancel}>Cancel</button>
          </div>
        )}
      </div>
    </main>
  );
}

function announcementState(a, today) {
  if (!a || !a.active) return { label: 'Off', on: false };
  if (a.start_date && a.start_date > today) return { label: `Scheduled \u00b7 starts ${fmt(a.start_date)}`, on: false };
  if (a.end_date && a.end_date < today) return { label: `Ended ${fmt(a.end_date)}`, on: false };
  return { label: a.end_date ? `Showing now \u00b7 through ${fmt(a.end_date)}` : 'Showing now \u00b7 no end date', on: true };
}

function AnnouncementPanel({ announcement }) {
  const today = todayInPacific();
  const live = announcement && announcement.active ? announcement : null;
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState(live ? live.message : '');
  const [startDate, setStartDate] = useState(live ? (live.start_date || '') : today);
  const [endDate, setEndDate] = useState(live ? (live.end_date || '') : '');
  const [saving, setSaving] = useState(false);
  const state = announcementState(announcement, today);

  async function post(payload) {
    setSaving(true);
    const res = await fetch('/api/admin/announcement', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      window.alert(body.error || 'That did not save. Nothing has been changed.');
      setSaving(false);
      return;
    }
    window.location.reload();
  }

  function save() {
    post({ action: 'save', id: live ? live.id : null, message, start_date: startDate, end_date: endDate });
  }

  function remove() {
    if (!live) return;
    if (!confirm('Take the announcement down from the site?')) return;
    post({ action: 'remove', id: live.id });
  }

  return (
    <div className="announce-panel">
      <div className="announce-panel-head">
        <span className="announce-panel-title">Site announcement</span>
        <span className={`announce-status ${state.on ? 'on' : ''}`}>{state.label}</span>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          {!open && <button className="btn btn-edit" onClick={() => setOpen(true)}>{live ? 'Edit' : 'Add announcement'}</button>}
          {!open && live && <button className="btn btn-reject" onClick={remove} disabled={saving}>Take down</button>}
        </div>
      </div>

      {!open && live && <p className="announce-preview">{live.message}</p>}

      {open && (
        <div className="announce-form">
          <label htmlFor="announce-message">Message</label>
          <textarea id="announce-message" value={message} maxLength={600} onChange={e => setMessage(e.target.value)} placeholder="Shown in a bar across the top of the public site. Email addresses and links become clickable." />
          <div className="form-hint">{message.length}/600</div>
          <div className="announce-dates">
            <div>
              <label htmlFor="announce-start">Show from</label>
              <input id="announce-start" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
            </div>
            <div>
              <label htmlFor="announce-end">Show through</label>
              <input id="announce-end" type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
              <div className="form-hint">Leave blank to keep it up until you take it down. Dates are Pacific.</div>
            </div>
          </div>
          <div className="review-actions" style={{ marginTop: 16 }}>
            <button className="btn btn-primary" onClick={save} disabled={saving || !message.trim()}>{saving ? 'Saving\u2026' : 'Save announcement'}</button>
            <button className="btn btn-edit" onClick={() => setOpen(false)} disabled={saving}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// v4 tabs: Settings (thresholds), Activity (undo), News (supplier updates)
// ---------------------------------------------------------------------------

function benefitVerified(r) {
  return (r.evidence?.checks || []).some(c => String(c.label).startsWith('Benefit found'));
}

function SettingsTab({ settings, recent }) {
  const [publish, setPublish] = useState(settings?.publish_threshold ?? 75);
  const [merge, setMerge] = useState(settings?.merge_threshold ?? 90);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const fresh = recent.filter(r => !r.duplicate_match);
  const publishable = fresh.filter(r => r.source === 'internal' && r.vendor && r.offer_overview && benefitVerified(r));
  const wouldPublish = publishable.filter(r => r.confidence >= publish).length;
  const repeats = recent.filter(r => r.duplicate_match && r.source === 'internal');
  const wouldMerge = repeats.filter(r => Math.round((r.duplicate_match.score || 0) * 100) >= merge).length;

  async function save() {
    setSaving(true); setSaved(false);
    const res = await fetch('/api/admin/settings', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ publish_threshold: publish, merge_threshold: merge })
    });
    setSaving(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      window.alert(body.error || 'Settings did not save.');
      return;
    }
    setSaved(true);
  }

  return (
    <div className="settings-panel">
      <div className="settings-row">
        <label htmlFor="publish-threshold"><strong>Publish without review at</strong> {publish}% confidence or higher</label>
        <input id="publish-threshold" type="range" min="40" max="100" step="1" value={publish} onChange={e => { setPublish(Number(e.target.value)); setSaved(false); }} />
        <p className="settings-help">
          Confidence is worked out from checks, not the AI&rsquo;s opinion: the benefit appears word for word in the email (40), known vendor (15),
          end date from a booking deadline or travel date (25) or estimated (15), the date appears in the email (10), the AI is sure it is an offer (10).
          An offer always waits for you if it came from outside MVT, has no vendor or overview, or its benefit cannot be found in the email.
        </p>
        <p className="settings-preview">
          {publishable.length || fresh.length
            ? <>At this setting, <strong>{wouldPublish}</strong> of the last {fresh.length} new offers would have published without review.</>
            : 'A preview appears here once offers have come through the updated pipeline.'}
        </p>
      </div>

      <div className="settings-row">
        <label htmlFor="merge-threshold"><strong>Merge repeats without review at</strong> {merge}% match or higher</label>
        <input id="merge-threshold" type="range" min="62" max="100" step="1" value={merge} onChange={e => { setMerge(Number(e.target.value)); setSaved(false); }} />
        <p className="settings-help">
          Matches below this, down to 62%, wait in Pending Review with Merge, Keep both and Discard. A merge keeps the existing offer&rsquo;s link and pin and adds any new files.
        </p>
        <p className="settings-preview">
          {repeats.length
            ? <>At this setting, <strong>{wouldMerge}</strong> of the last {repeats.length} repeats would have merged without review.</>
            : 'A preview appears here once repeats have come through the updated pipeline.'}
        </p>
      </div>

      <div className="review-actions">
        <button className="btn btn-approve" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>
        {saved && <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Saved. New emails use these settings.</span>}
      </div>
      <p className="settings-help">Everything that publishes or merges without you is listed on the Activity tab with an Undo button.</p>
    </div>
  );
}

const INFO_LABEL = {
  covert_skipped: 'Kept out of the library, covert fare'
};

const ACTIVITY_LABEL = {
  auto_publish: 'Published without review',
  auto_merge: 'Merged without review',
  manual_merge: 'Merged (bulk)',
  moved_to_news: 'Moved to News',
  covert_removed: 'Removed, covert fare (on Covert Fares board)'
};

function ActivityTab({ activity, offersById }) {
  const [busy, setBusy] = useState(null);

  async function undo(id) {
    setBusy(id);
    const res = await fetch('/api/admin/activity/undo', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    setBusy(null);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      window.alert(body.error || 'Undo did not work. Nothing has been changed.');
      return;
    }
    window.location.reload();
  }

  if (!activity.length) return <div className="empty">Nothing has been published, merged or moved automatically yet.</div>;
  return (
    <div className="activity-list">
      {activity.map(a => {
        const target = a.target_id ? offersById?.[a.target_id] : null;
        return (
          <div key={a.id} className={`activity-row ${a.undone_at ? 'activity-undone' : ''}`}>
            <div className="activity-main">
              <div className="activity-title">
                {ACTIVITY_LABEL[a.action] || INFO_LABEL[a.action] || a.action} · <strong>{a.vendor || 'Unnamed'}</strong>
                {a.score != null && <span className="dup-score">{a.score}%</span>}
              </div>
              <div className="activity-meta">
                {new Date(a.created_at).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                {a.details?.subject && <> · {a.details.subject}</>}
                {target && <> · into &ldquo;{(target.offer_overview || '').slice(0, 80)}&rdquo;</>}
                {a.undone_at && <> · undone</>}
              </div>
            </div>
            {!a.undone_at && ACTIVITY_LABEL[a.action] && (
              <button className="btn btn-edit" onClick={() => undo(a.id)} disabled={busy === a.id}>{busy === a.id ? 'Undoing…' : 'Undo'}</button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function NewsTab({ updates }) {
  async function setStatus(id, status) {
    const res = await fetch('/api/admin/updates', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status })
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      window.alert(body.error || 'That did not save.');
      return;
    }
    window.location.reload();
  }

  if (!updates.length) return <div className="empty">No supplier news yet. Openings, renovations and webinar invites land here instead of in offers.</div>;
  return (
    <>
      <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '0 0 14px' }}>
        Advisors see published items on <a href="/news" style={{ textDecoration: 'underline' }}>/news</a> until they expire, 90 days after arrival.
      </p>
      {updates.map(u => (
        <div key={u.id} className="review-card">
          <div className="review-card-meta">
            <span>{u.category || 'General'}</span><span>•</span>
            <span>{fmt(String(u.created_at).slice(0, 10))}</span><span>•</span>
            <span>Expires {fmt(u.expires_on)}</span><span>•</span>
            <span>{u.status === 'published' ? 'Visible to advisors' : 'Hidden'}</span>
          </div>
          <div className="review-card-vendor">{u.vendor || 'Unnamed supplier'}</div>
          <p style={{ fontSize: 14, color: 'var(--text-muted)', margin: '8px 0', lineHeight: 1.5 }}>{u.summary}</p>
          <div className="review-actions">
            {u.status === 'published'
              ? <button className="btn btn-reject" onClick={() => setStatus(u.id, 'hidden')}>Hide</button>
              : <button className="btn btn-approve" onClick={() => setStatus(u.id, 'published')}>Show to advisors</button>}
          </div>
        </div>
      ))}
    </>
  );
}
