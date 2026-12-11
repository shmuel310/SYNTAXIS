/**
 * Shared MACULA Clause Structure Renderer for both Hebrew (OT) and Greek (NT) (P7).
 * All dataset values are escaped via escapeHtml().
 */
import { escapeHtml } from './i18n.js';

const ROLE_COLORS = {
  v: 'bg-red-50 text-red-700 border-red-200',
  s: 'bg-blue-50 text-blue-700 border-blue-200',
  o: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  o2: 'bg-teal-50 text-teal-700 border-teal-200',
  io: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  p: 'bg-purple-50 text-purple-700 border-purple-200',
  pp: 'bg-amber-50 text-amber-800 border-amber-200',
  adv: 'bg-orange-50 text-orange-700 border-orange-200',
  c: 'bg-zinc-100 text-zinc-600 border-zinc-200'
};

const ROLE_LABELS = {
  v: 'V (Verb)',
  s: 'S (Subject)',
  o: 'O (Object)',
  o2: 'O2 (2nd Obj)',
  io: 'IO (Indirect)',
  p: 'P (Predicate)',
  pp: 'PP (Prep)',
  adv: 'Adv',
  c: 'Conj'
};

/**
 * Render MACULA clauses into a container element.
 * @param {HTMLElement} container
 * @param {object} opts
 * @param {'hbo'|'grc'} opts.lang
 * @param {Array<{id:string, rule:string, role?:string, w:number[]}>} opts.clauses
 * @param {Array<object>} opts.tokens - normalized tokens: { idx, displayWord, gloss, role, dep, unaligned }
 * @param {number} opts.selectedIdx
 * @param {function(number):void} opts.onSelect
 */
export function renderClauseView(container, { lang, clauses, tokens, selectedIdx, onSelect }) {
  if (!container) return;
  if (!Array.isArray(clauses) || clauses.length === 0) {
    container.innerHTML = `<div class="text-xs text-muted italic py-2">No MACULA clause structure loaded for this verse.</div>`;
    return;
  }

  const isRtl = lang === 'hbo';
  const fontClass = isRtl ? 'font-hebrew text-xl' : 'font-greek text-lg';

  const html = clauses.map((cl, cIdx) => {
    const chips = (cl.w || []).map(seq => {
      const tok = tokens[seq - 1];
      if (!tok) return '';
      const active = tok.idx === selectedIdx;
      const roleKey = tok.role || '';
      const badgeCls = ROLE_COLORS[roleKey] || 'bg-zinc-50 text-zinc-600 border-zinc-200';
      const roleLabel = ROLE_LABELS[roleKey] || (tok.dep ? `dep:${tok.dep}` : '');
      const unalignedNote = tok.unaligned ? ' <span class="text-[10px] text-amber-700">(unaligned)</span>' : '';
      return `
        <button type="button" data-clause-tok-idx="${tok.idx}"
          class="inline-flex flex-col items-center px-2.5 py-1.5 rounded-md border transition ${active ? 'border-accent bg-orange-50 ring-1 ring-accent' : 'border-hairline bg-white hover:border-zinc-400'}">
          <span class="${fontClass} text-ink leading-snug">${escapeHtml(tok.displayWord)}</span>
          <span class="text-[10px] text-muted truncate max-w-[110px]">${escapeHtml(tok.gloss || '')}</span>
          ${roleLabel ? `<span class="mt-0.5 text-[9px] font-mono px-1.5 py-0.2 rounded border ${badgeCls}">${escapeHtml(roleLabel)}</span>` : ''}${unalignedNote}
        </button>
      `;
    }).join('');

    return `
      <div class="border border-hairline rounded-lg p-3 bg-paper/60">
        <div class="flex items-center justify-between gap-2 mb-2">
          <span class="text-[11px] font-mono font-semibold text-ink">Clause #${cIdx + 1} · ${escapeHtml(cl.id || '')}</span>
          <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 border border-hairline">${escapeHtml(cl.rule || 'clause')}</span>
        </div>
        <div class="flex flex-wrap gap-2" dir="${isRtl ? 'rtl' : 'ltr'}">${chips}</div>
      </div>
    `;
  }).join('');

  container.innerHTML = `<div class="space-y-2.5">${html}</div>`;
  container.querySelectorAll('[data-clause-tok-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-clause-tok-idx'));
      if (typeof onSelect === 'function' && Number.isFinite(idx)) onSelect(idx);
    });
  });
}
