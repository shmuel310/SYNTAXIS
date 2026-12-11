/**
 * Single source of truth for grammar textbook citations (P3.1).
 * Loads data/references.json and formats verified vs unverified citations.
 */
import { escapeHtml } from './i18n.js';

let refsData = { works: {}, refs: {} };

export function setReferencesData(data) {
  if (data && typeof data === 'object') {
    refsData = {
      works: data.works || {},
      refs: data.refs || {}
    };
  }
}

export function getReferencesData() {
  return refsData;
}

export async function loadReferences(url = './data/references.json') {
  try {
    const res = await fetch(url);
    if (res.ok) {
      const json = await res.json();
      setReferencesData(json);
    }
  } catch (_) {
    // Fallback to empty refs table if offline/unavailable
  }
  return refsData;
}

/**
 * Format a reference ID into structured metadata.
 */
export function resolveRef(refId) {
  const entry = refsData.refs?.[refId];
  if (!entry) {
    return {
      id: refId,
      work: '',
      workTitle: refId,
      author: '',
      loc: '',
      verified: false,
      missing: true
    };
  }
  const work = refsData.works?.[entry.work] || {};
  return {
    id: refId,
    work: entry.work,
    workTitle: work.title || entry.work,
    author: work.author || entry.work,
    edition: work.edition || '',
    loc: entry.loc || '',
    verified: Boolean(entry.verified),
    verifiedBy: entry.verifiedBy || '',
    verifiedOn: entry.verifiedOn || '',
    missing: false
  };
}

/**
 * Plain-text citation label.
 */
export function formatRef(refId) {
  const r = resolveRef(refId);
  if (r.missing) return `${refId} (unverified)`;
  const base = `${r.author}${r.loc ? ' ' + r.loc : ''}`.trim();
  return r.verified ? `${base} ✓` : `${base} (unverified)`;
}

/**
 * HTML-safe badge for displaying a reference in the UI.
 */
export function formatRefHtml(refId) {
  const r = resolveRef(refId);
  if (r.missing) {
    return `<span class="text-stone-400 text-[11px]" title="Missing reference ID">${escapeHtml(refId)} (unverified)</span>`;
  }
  const label = `${r.author}${r.loc ? ' ' + r.loc : ''}`.trim();
  const title = `${r.workTitle}${r.edition ? ' (' + r.edition + ')' : ''}${r.verified ? ' — Verified' + (r.verifiedBy ? ' by ' + r.verifiedBy : '') : ' — Unverified'}`;
  if (r.verified) {
    return `<span class="inline-flex items-center gap-0.5 text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5 text-[11px] font-medium" title="${escapeHtml(title)}">${escapeHtml(label)} <span aria-label="verified">✓</span></span>`;
  }
  return `<span class="inline-flex items-center gap-0.5 text-stone-500 bg-stone-100 border border-stone-200 rounded px-1.5 py-0.5 text-[11px]" title="${escapeHtml(title)}">${escapeHtml(label)} <span class="text-[10px] opacity-75">(unverified)</span></span>`;
}

export function formatRefsListHtml(refIds) {
  if (!Array.isArray(refIds) || refIds.length === 0) return '';
  return refIds.map(formatRefHtml).join(' ');
}
