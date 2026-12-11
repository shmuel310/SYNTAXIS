/**
 * Shared Learning Loop (P5), Graded Reading (P6), and Admin Reference Verification (P3.1) UI modals.
 * Pure static client-side modals using escapeHtml() for all dynamic values.
 */
import { escapeHtml } from './i18n.js';
import { getReferencesData, setReferencesData } from './refs.js';
import {
  computeProgressStats,
  getDueLeitnerCards,
  loadLeitnerState,
  updateLeitnerCard,
  exportBackupJson,
  previewBackupImport,
  importBackupJson
} from './storage.js';

function ensureModalHost() {
  let host = document.getElementById('syntaxis-shared-modal-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'syntaxis-shared-modal-host';
    document.body.appendChild(host);
  }
  return host;
}

export function closeSharedModal() {
  const host = document.getElementById('syntaxis-shared-modal-host');
  if (host) host.innerHTML = '';
}

function openModalShell(title, subtitle, bodyHtml, { maxWidth = 'max-w-3xl' } = {}) {
  const host = ensureModalHost();
  host.innerHTML = `
    <div id="syntaxis-modal-backdrop" class="fixed inset-0 z-50 bg-zinc-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div class="bg-white border border-hairline rounded-xl ${maxWidth} w-full max-h-[88vh] flex flex-col shadow-xl overflow-hidden">
        <div class="px-5 py-3.5 border-b border-hairline flex items-center justify-between bg-zinc-50">
          <div>
            <h3 class="font-serif text-xl text-ink">${escapeHtml(title)}</h3>
            ${subtitle ? `<p class="text-xs text-muted">${escapeHtml(subtitle)}</p>` : ''}
          </div>
          <button id="syntaxis-modal-close" type="button" class="px-2.5 py-1 rounded-md hover:bg-zinc-200 text-muted hover:text-ink text-sm font-mono">✕</button>
        </div>
        <div id="syntaxis-modal-body" class="flex-1 overflow-y-auto p-5 space-y-4 text-sm text-ink">
          ${bodyHtml}
        </div>
      </div>
    </div>
  `;
  document.getElementById('syntaxis-modal-close')?.addEventListener('click', closeSharedModal);
  document.getElementById('syntaxis-modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target && e.target.id === 'syntaxis-modal-backdrop') closeSharedModal();
  });
  return document.getElementById('syntaxis-modal-body');
}

// ============================================================================
// P5.3 Progress Dashboard Modal (Heatmap + Weakest 5 + Syntax Accuracy)
// ============================================================================
export function openProgressModal({ testament = null, onDrillFeature = null, onOpenReview = null } = {}) {
  const stats = computeProgressStats({ testament });
  const due = getDueLeitnerCards({ testament });

  const pctCell = (bucket) => {
    if (!bucket || !bucket.total) return '<td class="px-3 py-2 text-center text-xs text-muted font-mono">—</td>';
    const pct = Math.round((bucket.ok / bucket.total) * 100);
    const cls = pct >= 85 ? 'bg-emerald-50 text-emerald-800' : pct >= 65 ? 'bg-amber-50 text-amber-800' : 'bg-red-50 text-red-800';
    return `<td class="px-3 py-2 text-center text-xs font-mono ${cls}">${pct}% <span class="text-[10px] opacity-70">(${bucket.ok}/${bucket.total})</span></td>`;
  };

  const rows = Object.entries(stats.heatmap).map(([feat, b]) => `
    <tr class="border-t border-hairline">
      <td class="px-3 py-2 font-mono text-xs font-medium">${escapeHtml(feat)}</td>
      ${pctCell(b.d7)}
      ${pctCell(b.d30)}
      ${pctCell(b.all)}
    </tr>
  `).join('');

  const weakestHtml = stats.weakest.length ? stats.weakest.map(w => `
    <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-md border border-hairline bg-paper">
      <div>
        <span class="font-mono text-xs font-semibold text-ink">${escapeHtml(w.feature)}</span>
        <span class="ml-2 text-xs text-muted">${Math.round(w.accuracy * 100)}% (${w.ok}/${w.total})</span>
      </div>
      <button type="button" data-drill-feat="${escapeHtml(w.feature)}" class="px-2.5 py-1 rounded bg-accent hover:bg-accentDark text-white text-xs font-medium">Drill 20</button>
    </div>
  `).join('') : '<p class="text-xs text-muted">Check a few words first to populate your weakest features.</p>';

  const synRows = Object.entries(stats.syntaxByDomain).map(([dom, b]) => {
    const pct = b.total ? Math.round((b.ok / b.total) * 100) : 0;
    return `<div class="flex items-center justify-between text-xs py-1 border-b border-hairline/60">
      <span class="font-mono">${escapeHtml(dom)}</span>
      <span class="font-mono font-semibold">${pct}% (${b.ok}/${b.total})</span>
    </div>`;
  }).join('') || '<p class="text-xs text-muted">No checked or derived syntax answers recorded yet.</p>';

  const body = `
    <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-paper border border-hairline">
      <div class="text-xs">
        <strong>${stats.totalEvents}</strong> check events logged · <strong>${due.length}</strong> Leitner review cards due now
      </div>
      <button id="prog-open-review" type="button" class="px-3 py-1.5 rounded-md bg-zinc-900 text-white text-xs font-medium hover:bg-zinc-800">
        Open Review Queue (${due.length})
      </button>
    </div>
    <div>
      <h4 class="font-serif text-base text-ink mb-2">Feature Accuracy Heatmap</h4>
      <div class="overflow-x-auto border border-hairline rounded-lg">
        <table class="w-full text-left border-collapse">
          <thead class="bg-zinc-50 text-[11px] font-mono uppercase text-muted">
            <tr><th class="px-3 py-2">Feature</th><th class="px-3 py-2 text-center">Last 7d</th><th class="px-3 py-2 text-center">Last 30d</th><th class="px-3 py-2 text-center">All Time</th></tr>
          </thead>
          <tbody>${rows || '<tr><td colspan="4" class="px-3 py-4 text-center text-xs text-muted">No morphology checks recorded yet.</td></tr>'}</tbody>
        </table>
      </div>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div>
        <h4 class="font-serif text-base text-ink mb-2">Weakest 5 Features</h4>
        <div class="space-y-2">${weakestHtml}</div>
      </div>
      <div>
        <h4 class="font-serif text-base text-ink mb-2">Syntax Accuracy (Checked / Derived Only)</h4>
        <div class="p-3 rounded-lg border border-hairline bg-paper/60">${synRows}</div>
      </div>
    </div>
  `;

  const bodyEl = openModalShell('Learning Progress & Diagnostics', 'Feature heatmap, weakest 5 features, and verified syntax accuracy', body);
  bodyEl.querySelector('#prog-open-review')?.addEventListener('click', () => {
    closeSharedModal();
    if (typeof onOpenReview === 'function') onOpenReview();
  });
  bodyEl.querySelectorAll('[data-drill-feat]').forEach(btn => {
    btn.addEventListener('click', () => {
      const feat = btn.getAttribute('data-drill-feat');
      closeSharedModal();
      if (typeof onDrillFeature === 'function') onDrillFeature(feat);
    });
  });
}

// ============================================================================
// P5.4 Leitner 5-Box Review Queue Modal
// ============================================================================
export function openReviewQueueModal({ testament = null, onJumpToCard = null } = {}) {
  const due = getDueLeitnerCards({ testament });
  const allDeck = Object.values(loadLeitnerState()).filter(c => !testament || c.testament === testament);

  const cardsHtml = due.length ? due.slice(0, 25).map(c => `
    <div class="p-3 rounded-lg border border-hairline bg-paper flex flex-wrap items-center justify-between gap-2">
      <div>
        <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">Box ${c.box}</span>
        <span class="ml-2 font-semibold text-base ${c.testament === 'hbo' ? 'font-hebrew text-xl' : 'font-greek'}">${escapeHtml(c.word || c.lemma || c.ref)}</span>
        <span class="ml-2 text-xs font-mono text-muted">${escapeHtml(c.ref)} · ${escapeHtml(c.code || '')}</span>
      </div>
      <div class="flex items-center gap-1.5">
        <button type="button" data-review-jump="${escapeHtml(c.key)}" class="px-2.5 py-1 rounded border border-hairline bg-white hover:bg-zinc-50 text-xs font-medium">Practice in Verse</button>
        <button type="button" data-review-pass="${escapeHtml(c.key)}" class="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-medium">Got it (Box ${Math.min(5, c.box + 1)})</button>
        <button type="button" data-review-miss="${escapeHtml(c.key)}" class="px-2.5 py-1 rounded bg-red-600 text-white text-xs font-medium">Again (Box 1)</button>
      </div>
    </div>
  `).join('') : `
    <div class="p-6 text-center rounded-lg border border-hairline bg-paper">
      <p class="font-medium text-ink">No cards due right now!</p>
      <p class="text-xs text-muted mt-1">${allDeck.length} total cards tracked across Leitner boxes 1–5 (1 / 2 / 4 / 8 / 16 day intervals).</p>
    </div>
  `;

  const bodyEl = openModalShell('Spaced Review Queue (Leitner 5-Box)', `${due.length} due now · ${allDeck.length} tracked`, `<div class="space-y-2.5">${cardsHtml}</div>`);
  const cardByKey = new Map(due.map(c => [c.key, c]));

  bodyEl.querySelectorAll('[data-review-jump]').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = cardByKey.get(btn.getAttribute('data-review-jump'));
      closeSharedModal();
      if (card && typeof onJumpToCard === 'function') onJumpToCard(card);
    });
  });
  bodyEl.querySelectorAll('[data-review-pass]').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = cardByKey.get(btn.getAttribute('data-review-pass'));
      if (card) {
        updateLeitnerCard(card, true);
        openReviewQueueModal({ testament, onJumpToCard });
      }
    });
  });
  bodyEl.querySelectorAll('[data-review-miss]').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = cardByKey.get(btn.getAttribute('data-review-miss'));
      if (card) {
        updateLeitnerCard(card, false);
        openReviewQueueModal({ testament, onJumpToCard });
      }
    });
  });
}

// ============================================================================
// P5.5 Paradigm Pop-Out Modal (Attested Forms Only — Never Invented)
// ============================================================================
export function openParadigmModal({ lang, lemma, currentForm, rows, cols, cells, note = '' }) {
  const fontCls = lang === 'hbo' ? 'font-hebrew text-lg' : 'font-greek text-base';
  const headHtml = cols.map(c => `<th class="px-2.5 py-2 text-center font-mono text-[11px] uppercase text-muted">${escapeHtml(c)}</th>`).join('');
  const bodyRows = rows.map(r => {
    const tds = cols.map(c => {
      const entry = cells[`${r}|${c}`];
      if (!entry || !entry.forms || entry.forms.length === 0) {
        return '<td class="px-2.5 py-2 text-center text-zinc-300 font-mono text-xs">—</td>';
      }
      const isCur = entry.forms.some(f => f.word === currentForm);
      const rendered = entry.forms.slice(0, 3).map(f =>
        `<div class="${fontCls} ${f.word === currentForm ? 'font-bold text-accent' : 'text-ink'}">${escapeHtml(f.word)} <span class="text-[10px] font-mono text-muted">×${f.count}</span></div>`
      ).join('');
      return `<td class="px-2.5 py-2 text-center align-top ${isCur ? 'bg-orange-50' : ''}">${rendered}</td>`;
    }).join('');
    return `<tr class="border-t border-hairline"><th class="px-2.5 py-2 text-left font-mono text-xs bg-zinc-50 text-ink">${escapeHtml(r)}</th>${tds}</tr>`;
  }).join('');

  const html = `
    ${note ? `<p class="text-xs text-muted bg-paper border border-hairline rounded-md px-3 py-2">${escapeHtml(note)}</p>` : ''}
    <div class="overflow-x-auto border border-hairline rounded-lg">
      <table class="w-full border-collapse">
        <thead class="bg-zinc-50"><tr><th class="px-2.5 py-2 text-left text-[11px] font-mono text-muted">Form</th>${headHtml}</tr></thead>
        <tbody>${bodyRows}</tbody>
      </table>
    </div>
    <p class="text-[11px] text-muted">Only corpus-attested forms are displayed; unattested paradigm cells remain blank.</p>
  `;
  openModalShell(`Attested Paradigm: ${lemma}`, 'Collected from loaded corpus data (no invented forms)', html, { maxWidth: 'max-w-4xl' });
}

// ============================================================================
// P5.8 Export / Import Backup Modal
// ============================================================================
export function openBackupModal({ onAfterImport = null } = {}) {
  const body = `
    <div class="p-4 rounded-lg border border-hairline bg-paper space-y-2">
      <h4 class="font-serif text-base text-ink">Export My Work</h4>
      <p class="text-xs text-muted">Downloads a single JSON file with all Hebrew &amp; Greek parsing notes, check event history, and Leitner review boxes.</p>
      <button id="bk-btn-export" type="button" class="px-3.5 py-2 rounded-md bg-accent hover:bg-accentDark text-white text-xs font-medium">Download syntaxis-backup.json</button>
    </div>
    <div class="p-4 rounded-lg border border-hairline bg-paper space-y-2">
      <h4 class="font-serif text-base text-ink">Import &amp; Merge Backup</h4>
      <p class="text-xs text-muted">Merges imported data with existing local work (newer timestamp wins per verse/word). Nothing is deleted.</p>
      <input id="bk-file-input" type="file" accept="application/json,.json" class="block w-full text-xs text-muted file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-hairline file:bg-white file:text-xs file:font-medium">
      <div id="bk-preview-box" class="hidden p-3 rounded-md bg-white border border-hairline text-xs space-y-2"></div>
    </div>
  `;
  const bodyEl = openModalShell('Backup & Restore Local Work', 'Offline-first JSON export & merge import', body, { maxWidth: 'max-w-xl' });

  bodyEl.querySelector('#bk-btn-export')?.addEventListener('click', () => {
    const payload = exportBackupJson();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `syntaxis-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  const fileInput = bodyEl.querySelector('#bk-file-input');
  const previewBox = bodyEl.querySelector('#bk-preview-box');
  let pendingObj = null;

  fileInput?.addEventListener('change', async () => {
    const f = fileInput.files?.[0];
    if (!f) return;
    try {
      const txt = await f.text();
      pendingObj = JSON.parse(txt);
      const prev = previewBackupImport(pendingObj);
      previewBox.classList.remove('hidden');
      previewBox.innerHTML = `
        <div>Ready to merge: <strong>${prev.hebrewWords}</strong> Hebrew words, <strong>${prev.greekWords}</strong> Greek words, <strong>${prev.events}</strong> events, <strong>${prev.leitnerCards}</strong> Leitner cards.</div>
        <button id="bk-btn-confirm" type="button" class="px-3 py-1.5 rounded bg-emerald-600 text-white text-xs font-medium">Confirm Merge Import</button>
      `;
      previewBox.querySelector('#bk-btn-confirm')?.addEventListener('click', () => {
        importBackupJson(pendingObj);
        closeSharedModal();
        if (typeof onAfterImport === 'function') onAfterImport();
      });
    } catch (err) {
      previewBox.classList.remove('hidden');
      previewBox.innerHTML = `<span class="text-red-600">Error reading backup: ${escapeHtml(err.message)}</span>`;
    }
  });
}

// ============================================================================
// P6 Graded Reading Curriculum Modal (Grammar + Chapter N + Suggested Verses)
// ============================================================================
export function openCurriculumModal({ lang, curricula, activeId, activeChapter, suggestedVerses = [], onApply, onJumpVerse }) {
  const langCurricula = curricula.filter(c => c.lang === lang);
  const selected = langCurricula.find(c => c.id === activeId) || langCurricula[0] || null;
  const maxCh = selected ? Math.max(...selected.chapters.map(c => c.n)) : 34;

  const optsHtml = `<option value="">Off (Test all morphology fields)</option>` + langCurricula.map(c =>
    `<option value="${escapeHtml(c.id)}" ${c.id === activeId ? 'selected' : ''}>${escapeHtml(c.title)}</option>`
  ).join('');

  const chOpts = selected ? selected.chapters.map(c =>
    `<option value="${c.n}" ${Number(activeChapter) === c.n ? 'selected' : ''}>Ch. ${c.n} — ${escapeHtml(c.title || '')}</option>`
  ).join('') : '';

  const sugHtml = suggestedVerses.length ? suggestedVerses.map(sv => `
    <button type="button" data-sug-ref="${escapeHtml(sv.ref)}" class="w-full text-left px-3 py-2 rounded-md border border-hairline bg-white hover:bg-orange-50 flex items-center justify-between text-xs">
      <span class="font-medium text-ink">${escapeHtml(sv.label || sv.ref)}</span>
      <span class="font-mono ${sv.pct >= 90 ? 'text-emerald-700 font-semibold' : 'text-muted'}">${sv.pct}% covered (${sv.covered}/${sv.total})</span>
    </button>
  `).join('') : '<p class="text-xs text-muted">Choose a textbook and chapter above to rank suggested verses by coverage.</p>';

  const body = `
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg bg-paper border border-hairline">
      <div>
        <label class="block text-[11px] font-mono uppercase text-muted mb-1">Elementary Grammar</label>
        <select id="cur-sel-grammar" class="w-full text-xs bg-white border border-hairline rounded px-2.5 py-2">${optsHtml}</select>
      </div>
      <div>
        <label class="block text-[11px] font-mono uppercase text-muted mb-1">I have finished chapter</label>
        <select id="cur-sel-chapter" class="w-full text-xs bg-white border border-hairline rounded px-2.5 py-2">${chOpts}</select>
      </div>
    </div>
    <p class="text-xs text-muted">Forms not yet covered by your selected chapter are automatically filled and greyed out so you focus on grammar you have learned.</p>
    <div class="flex justify-end">
      <button id="cur-btn-apply" type="button" class="px-3.5 py-1.5 rounded-md bg-accent hover:bg-accentDark text-white text-xs font-medium">Apply Curriculum Filter</button>
    </div>
    <div>
      <h4 class="font-serif text-base text-ink mb-2">Suggested Verses (≥ 90% coverage first)</h4>
      <div class="space-y-1.5 max-h-64 overflow-y-auto">${sugHtml}</div>
    </div>
  `;

  const bodyEl = openModalShell('Graded Reading by Textbook Chapter', `Up to chapter ${maxCh}`, body);
  bodyEl.querySelector('#cur-btn-apply')?.addEventListener('click', () => {
    const gid = bodyEl.querySelector('#cur-sel-grammar')?.value || '';
    const chN = Number(bodyEl.querySelector('#cur-sel-chapter')?.value || 0);
    closeSharedModal();
    if (typeof onApply === 'function') onApply(gid, gid ? chN : 0);
  });
  bodyEl.querySelectorAll('[data-sug-ref]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ref = btn.getAttribute('data-sug-ref');
      closeSharedModal();
      if (typeof onJumpVerse === 'function') onJumpVerse(ref);
    });
  });
}

// ============================================================================
// P3.1 Owner Reference Verification UI (?admin=1)
// ============================================================================
export function openAdminRefsModal() {
  const data = getReferencesData();
  const entries = Object.entries(data.refs || {});
  const verifiedCount = entries.filter(([, r]) => r.verified).length;

  const rowsHtml = entries.map(([id, r]) => `
    <tr class="border-t border-hairline text-xs" data-ref-row="${escapeHtml(id)}">
      <td class="px-2 py-1.5 font-mono text-[11px] text-ink">${escapeHtml(id)}</td>
      <td class="px-2 py-1.5 font-mono text-[11px] text-muted">${escapeHtml(r.work)}</td>
      <td class="px-2 py-1.5"><input type="text" data-ref-loc="${escapeHtml(id)}" value="${escapeHtml(r.loc || '')}" class="w-full px-2 py-1 border border-hairline rounded text-xs font-mono"></td>
      <td class="px-2 py-1.5 text-center"><input type="checkbox" data-ref-ver="${escapeHtml(id)}" ${r.verified ? 'checked' : ''}></td>
    </tr>
  `).join('');

  const body = `
    <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-paper border border-hairline">
      <span class="text-xs"><strong>${verifiedCount} / ${entries.length}</strong> references verified (${entries.length ? Math.round((verifiedCount / entries.length) * 100) : 0}%)</span>
      <button id="admin-download-refs" type="button" class="px-3 py-1.5 rounded bg-accent hover:bg-accentDark text-white text-xs font-medium">Download references.json</button>
    </div>
    <input id="admin-ref-filter" type="text" placeholder="Filter by ref ID, work, or locator..." class="w-full px-3 py-2 border border-hairline rounded-md text-xs">
    <div class="overflow-x-auto border border-hairline rounded-lg max-h-[52vh]">
      <table class="w-full border-collapse">
        <thead class="bg-zinc-50 sticky top-0 text-[11px] font-mono uppercase text-muted">
          <tr><th class="px-2 py-2 text-left">Ref ID</th><th class="px-2 py-2 text-left">Work</th><th class="px-2 py-2 text-left">Locator</th><th class="px-2 py-2 text-center">Verified ✓</th></tr>
        </thead>
        <tbody id="admin-ref-tbody">${rowsHtml}</tbody>
      </table>
    </div>
  `;

  const bodyEl = openModalShell('Reference Verification Editor (?admin=1)', 'Edit locators, tick verified references, and download updated data/references.json', body, { maxWidth: 'max-w-5xl' });

  const filterInput = bodyEl.querySelector('#admin-ref-filter');
  filterInput?.addEventListener('input', () => {
    const q = filterInput.value.toLowerCase().trim();
    bodyEl.querySelectorAll('[data-ref-row]').forEach(tr => {
      tr.style.display = !q || tr.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  });

  bodyEl.querySelector('#admin-download-refs')?.addEventListener('click', () => {
    const updated = JSON.parse(JSON.stringify(data));
    const today = new Date().toISOString().slice(0, 10);
    bodyEl.querySelectorAll('[data-ref-loc]').forEach(inp => {
      const id = inp.getAttribute('data-ref-loc');
      if (updated.refs[id]) updated.refs[id].loc = inp.value.trim();
    });
    bodyEl.querySelectorAll('[data-ref-ver]').forEach(cb => {
      const id = cb.getAttribute('data-ref-ver');
      if (updated.refs[id]) {
        const was = Boolean(updated.refs[id].verified);
        updated.refs[id].verified = cb.checked;
        if (cb.checked && !was) {
          updated.refs[id].verifiedBy = 'owner';
          updated.refs[id].verifiedOn = today;
        }
      }
    });
    setReferencesData(updated);
    const blob = new Blob([JSON.stringify(updated, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'references.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}
