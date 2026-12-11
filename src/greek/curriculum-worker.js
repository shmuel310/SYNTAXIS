/**
 * Web Worker for pre-computing Greek graded-reading suggested verses (P6).
 * Receives { verses: Array<{ ref, label, rmacs: string[] }>, curriculum, maxChapter, limit }
 * and posts back { results: Array<{ ref, label, covered, total, ratio, pct }> }.
 */
import { decodeRMAC } from './rmac.js';
import { rankSuggestedVerses } from '../shared/curriculum.js';

self.onmessage = (ev) => {
  const { verses, curriculum, maxChapter, limit = 30 } = ev.data || {};
  if (!Array.isArray(verses) || !curriculum) {
    self.postMessage({ results: [] });
    return;
  }
  const entries = verses.map(v => ({
    ref: v.ref,
    label: v.label || v.ref,
    decodedTokens: (v.rmacs || []).map(code => decodeRMAC(code))
  }));
  const results = rankSuggestedVerses(entries, curriculum, maxChapter, { limit });
  self.postMessage({ results });
};
