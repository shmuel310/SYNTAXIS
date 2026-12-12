/**
 * Shared MACULA Clause Structure Renderer, Salience View, Exporters,
 * and Non-Blocking Theological Inspection Drawer for Hebrew (OT) & Greek (NT).
 * All dataset values are escaped via escapeHtml().
 */
import { escapeHtml } from './i18n.js';

const ROLE_COLORS = {
  v: 'bg-red-50 text-red-700 border-red-200',
  vc: 'bg-red-50 text-red-700 border-red-200',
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
  vc: 'VC (Copula)',
  s: 'S (Subject)',
  o: 'O (Object)',
  o2: 'O2 (2nd Obj)',
  io: 'IO (Indirect)',
  p: 'P (Predicate)',
  pp: 'PP (Prep)',
  adv: 'Adv',
  c: 'Conj'
};

const BADGE_TONES = {
  amber: 'bg-amber-100 text-amber-900 border-amber-300',
  blue: 'bg-blue-100 text-blue-900 border-blue-300',
  emerald: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  rose: 'bg-rose-100 text-rose-900 border-rose-300',
  indigo: 'bg-indigo-100 text-indigo-900 border-indigo-300',
  purple: 'bg-purple-100 text-purple-900 border-purple-300',
  teal: 'bg-teal-100 text-teal-900 border-teal-300',
  orange: 'bg-orange-100 text-orange-900 border-orange-300',
  accent: 'bg-orange-900 text-white border-orange-950',
  zinc: 'bg-zinc-200 text-zinc-800 border-zinc-300'
};

const RELATION_TITLE = {
  GROUND: 'Ground',
  PURPOSE: 'Purpose',
  RESULT: 'Result',
  INFERENCE: 'Inference',
  CONTRAST: 'Contrast',
  CONDITION: 'Condition',
  COMPARISON: 'Comparison',
  RELATIVE: 'Relative',
  ATTENTION: 'Attention',
  OFFLINE: 'Background / Offline',
  NOMINAL: 'Nominal / Identity',
  FOREGROUND: 'Mainline',
  COMMAND: 'Command'
};

const SUBORDINATE_RULE_RE = /sub|rel|ptc|inf|detcl|advcl|o-cl|s-cl|embed|dep/i;
const SUBORDINATE_BADGES = new Set(['GROUND', 'PURPOSE', 'RESULT', 'CONDITION', 'COMPARISON', 'RELATIVE', 'OFFLINE']);

/**
 * Pure helper: infer clause nesting depth (0 = main/independent, 1+ = subordinate)
 * and logical relation label for each MACULA clause.
 */
export function inferClauseHierarchy(clauses = [], tokens = [], lang = 'grc', salienceMap = {}) {
  let hasSeenMain = false;
  return (clauses || []).map((cl, idx) => {
    const clTokens = (cl.w || []).map(seq => tokens[seq - 1]).filter(Boolean);
    let leadBadge = null;
    let leadMarker = '';
    for (const tok of clTokens) {
      const sal = salienceMap?.[tok.idx];
      if (sal?.badge && SUBORDINATE_BADGES.has(sal.badge)) {
        leadBadge = sal.badge;
        leadMarker = tok.displayWord || tok.word || '';
        break;
      }
    }
    if (!leadBadge) {
      for (const tok of clTokens) {
        const sal = salienceMap?.[tok.idx];
        if (sal?.badge && ['INFERENCE', 'CONTRAST', 'COMMAND', 'FOREGROUND', 'NOMINAL'].includes(sal.badge)) {
          leadBadge = sal.badge;
          leadMarker = tok.displayWord || tok.word || '';
          break;
        }
      }
    }

    const ruleStr = String(cl.rule || '');
    let level = typeof cl.depth === 'number' ? cl.depth : 0;
    if (typeof cl.depth !== 'number') {
      const ruleSub = SUBORDINATE_RULE_RE.test(ruleStr);
      const badgeSub = Boolean(leadBadge && SUBORDINATE_BADGES.has(leadBadge));
      if (ruleSub || (badgeSub && hasSeenMain)) {
        level = 1;
      } else {
        level = 0;
        hasSeenMain = true;
      }
    }

    let relationLabel = '';
    if (leadBadge) {
      const base = RELATION_TITLE[leadBadge] || leadBadge;
      relationLabel = leadMarker ? `${base} (${leadMarker})` : base;
    } else if (level > 0) {
      if (/rel/i.test(ruleStr)) relationLabel = 'Relative';
      else if (/ptc/i.test(ruleStr)) relationLabel = 'Participial';
      else if (/inf/i.test(ruleStr)) relationLabel = 'Infinitive';
      else if (/det/i.test(ruleStr)) relationLabel = 'Substantival / Relative';
      else relationLabel = 'Subordinate';
    }

    return {
      ...cl,
      clauseIndex: idx,
      level,
      leadBadge,
      leadMarker,
      relationLabel,
      tokens: clTokens
    };
  });
}

function formatClauseGlossText(clTokens) {
  return clTokens
    .map(t => (t.gloss || t.displayWord || '').trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatClauseOrigText(clTokens) {
  return clTokens
    .map(t => (t.displayWord || '').trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Pure helper: Deterministic Structural Skeleton Markdown Outline Exporter (Phase 2.4).
 * Independent / Main Clauses -> `## [Clause Text]`
 * Subordinate Clauses -> Indented bullet points prefixed with logical relation.
 */
export function buildMarkdownOutline({
  verseRef = '',
  clauses = [],
  tokens = [],
  lang = 'grc',
  depth = 'preacher',
  salienceMap = {}
}) {
  const enriched = inferClauseHierarchy(clauses, tokens, lang, salienceMap);
  const lines = [];
  if (verseRef) {
    lines.push(`# ${verseRef} — Structural Outline`);
    lines.push('');
  }
  for (const cl of enriched) {
    const glossText = formatClauseGlossText(cl.tokens);
    const origText = formatClauseOrigText(cl.tokens);
    const textBody = depth === 'structure'
      ? (glossText || origText)
      : (glossText && origText && glossText !== origText ? `${glossText} _(${origText})_` : (glossText || origText));
    if (!textBody) continue;

    if (cl.level === 0) {
      const prefix = cl.leadBadge && ['CONTRAST', 'INFERENCE', 'RESULT', 'COMMAND'].includes(cl.leadBadge)
        ? `[${cl.leadBadge}] `
        : '';
      lines.push(`## ${prefix}${textBody}`);
    } else {
      const indent = '  '.repeat(Math.max(0, cl.level - 1));
      const rel = cl.relationLabel || 'Subordinate';
      lines.push(`${indent}- **${rel}:** ${textBody}`);
    }
  }
  return lines.join('\n').trim() + '\n';
}

/**
 * Pure helper: OIA Handoff Exporter ready to paste into oia-study-guild (Phase 2.4).
 */
export function buildOiaHandoff({
  verseRef = '',
  clause = null,
  tokens = [],
  lang = 'grc',
  token = null,
  salience = null,
  taxonomyEntry = null,
  guardrails = []
}) {
  const lines = [];
  const headerRef = verseRef || 'Passage';
  const clLabel = clause?.id ? ` (${clause.id}${clause.rule ? ' · ' + clause.rule : ''})` : '';
  lines.push(`### OIA Exegetical Note — ${headerRef}${clLabel}`);

  if (clause && Array.isArray(clause.w)) {
    const clToks = clause.w.map(seq => tokens[seq - 1]).filter(Boolean);
    const orig = formatClauseOrigText(clToks);
    const gloss = formatClauseGlossText(clToks);
    lines.push(`- **Observation (Clause):** ${gloss}${orig ? ` — \`${orig}\`` : ''}`);
  }
  if (token) {
    const tokLabel = `${token.displayWord || ''}${token.gloss ? ` ("${token.gloss}")` : ''}`;
    const morphBit = token.morphSummary ? ` [${token.morphSummary}]` : '';
    const badgeBit = salience?.badge ? ` · Signal: **${salience.badge}**` : '';
    lines.push(`- **Focal Token:** ${tokLabel}${morphBit}${badgeBit}`);
  }
  if (taxonomyEntry) {
    const fnName = taxonomyEntry.name || taxonomyEntry.en || taxonomyEntry.label || taxonomyEntry.id;
    lines.push(`- **Structural Function:** ${fnName}${taxonomyEntry.key || taxonomyEntry.desc ? ` — ${taxonomyEntry.key || taxonomyEntry.desc}` : ''}`);
    if (taxonomyEntry.theological_stakes) {
      lines.push(`- **Theological Stakes:** ${taxonomyEntry.theological_stakes}`);
    }
    if (taxonomyEntry.interpretive_fork) {
      lines.push(`- **Interpretive Fork:** ${taxonomyEntry.interpretive_fork}`);
    }
    if (taxonomyEntry.homiletical_prompt) {
      lines.push(`- **Application / Homiletical Prompt:** ${taxonomyEntry.homiletical_prompt}`);
    }
  }
  if (Array.isArray(guardrails) && guardrails.length > 0) {
    const g = guardrails[0];
    lines.push(`- **Exegetical Guardrail (!):** ${g.title} — ${g.warning_en}`);
  }
  return lines.join('\n');
}

async function copyTextToClipboard(text) {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    return true;
  } catch {
    return false;
  }
}

/**
 * Render MACULA clauses into a container element with 3-tier Display Density,
 * Salience Filtering, Discourse Badges, Guardrail Indicators, and Markdown/OIA Exporters.
 */
export function renderClauseView(container, {
  lang,
  clauses,
  tokens,
  selectedIdx,
  onSelect,
  onInspect = null,
  depth = 'student',
  salienceMap = {},
  guardrailMap = {},
  verseRef = '',
  uiLang = 'en',
  onToast = null
}) {
  if (!container) return;
  if (!Array.isArray(clauses) || clauses.length === 0) {
    container.innerHTML = `<div class="text-xs text-muted italic py-2">No MACULA clause structure loaded for this verse yet.</div>`;
    return;
  }

  const isRtl = lang === 'hbo';
  const isStructure = depth === 'structure';
  const isPreacher = depth === 'preacher';
  const fontClass = isRtl ? 'heb text-xl font-semibold' : 'font-greek text-lg';

  const enrichedClauses = inferClauseHierarchy(clauses, tokens, lang, salienceMap);

  const toolbarHtml = `
    <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-hairline">
      <div class="flex flex-wrap items-center gap-2 text-[11px] font-mono text-muted">
        <span class="px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 border border-hairline">
          ${isStructure ? (uiLang === 'zh' ? '純結構模式（英文意譯）' : 'Structure Only · Glosses') : isPreacher ? (uiLang === 'zh' ? '講道速覽（顯著性過濾）' : 'Preacher Triage · Salience Active') : (uiLang === 'zh' ? '學者／學生模式' : 'Scholar / Student')}
        </span>
        ${isPreacher ? `<span class="inline-flex items-center gap-1 text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded"><span class="font-bold">!</span> ${uiLang === 'zh' ? '釋經謬誤警示' : 'Fallacy Guardrail'}</span>` : ''}
      </div>
      <div class="flex items-center gap-1.5">
        <button type="button" data-action="copy-outline" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-hairline bg-white hover:border-accent hover:text-accent transition-colors">
          <span>${uiLang === 'zh' ? '複製結構大綱 (Markdown)' : 'Copy Outline (Markdown)'}</span>
        </button>
      </div>
    </div>
  `;

  const html = enrichedClauses.map((cl, cIdx) => {
    const indentPx = Math.min(cl.level, 3) * 24;
    const isSub = cl.level > 0;

    const chips = (cl.w || []).map(seq => {
      const tok = tokens[seq - 1];
      if (!tok) return '';
      const active = tok.idx === selectedIdx;
      const roleKey = tok.role || '';
      const badgeCls = ROLE_COLORS[roleKey] || 'bg-zinc-50 text-zinc-600 border-zinc-200';
      const roleLabel = ROLE_LABELS[roleKey] || (tok.dep ? `dep:${tok.dep}` : '');
      const sal = salienceMap?.[tok.idx] || { level: 'high', badge: null, badgeTone: null };
      const isDimmed = isPreacher && sal.level === 'low' && !active;
      const isHighSignal = isPreacher && sal.level === 'high';
      const guardrails = guardrailMap?.[tok.idx] || [];
      const hasGuardrail = isPreacher && guardrails.length > 0;

      const discourseBadgeHtml = sal.badge
        ? `<span class="text-[9px] font-mono font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full border ${BADGE_TONES[sal.badgeTone] || BADGE_TONES.zinc}">${escapeHtml(sal.badge)}</span>`
        : '';

      const guardrailBadgeHtml = hasGuardrail
        ? `<span class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-100 text-amber-900 border border-amber-400 text-[10px] font-mono font-bold" title="${escapeHtml(guardrails[0].title)}">!</span>`
        : '';

      if (isStructure) {
        // Structure Only: English glosses only, no original script or RMAC/OSHB codes
        return `
          <button type="button" data-clause-tok-idx="${tok.idx}"
            class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border transition text-left ${active ? 'border-accent bg-orange-50 ring-1 ring-accent' : 'border-hairline bg-white hover:border-zinc-400'}">
            ${discourseBadgeHtml}
            <span class="text-sm font-medium text-ink">${escapeHtml(tok.gloss || '—')}</span>
          </button>
        `;
      }

      const unalignedNote = tok.unaligned ? ' <span class="text-[10px] text-amber-700">(unaligned)</span>' : '';
      const salienceClass = isDimmed ? 'salience-low' : (isHighSignal ? 'salience-high' : '');

      return `
        <button type="button" data-clause-tok-idx="${tok.idx}"
          class="relative inline-flex flex-col items-center px-2.5 py-1.5 rounded-md border transition ${salienceClass} ${active ? 'border-accent bg-orange-50 ring-1 ring-accent' : isHighSignal ? 'border-accent/40 bg-white shadow-[0_1px_2px_rgba(154,52,18,0.08)] hover:border-accent' : 'border-hairline bg-white hover:border-zinc-400'}">
          ${(discourseBadgeHtml || guardrailBadgeHtml) ? `<div class="flex items-center gap-1 mb-0.5">${discourseBadgeHtml}${guardrailBadgeHtml}</div>` : ''}
          <span class="${fontClass} text-ink leading-snug">${escapeHtml(tok.displayWord)}</span>
          <span class="text-[10px] text-muted truncate max-w-[120px]">${escapeHtml(tok.gloss || '')}</span>
          ${!isPreacher && roleLabel ? `<span class="mt-0.5 text-[9px] font-mono px-1.5 py-0.2 rounded border ${badgeCls}">${escapeHtml(roleLabel)}</span>` : ''}${unalignedNote}
        </button>
      `;
    }).join('');

    const relBadge = cl.relationLabel
      ? `<span class="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-accentSoft text-accent border border-accent/30">${escapeHtml(cl.relationLabel)}</span>`
      : '';

    return `
      <div class="relative" style="margin-left: ${indentPx}px;">
        ${isSub ? `<div class="absolute -left-3 top-0 bottom-0 w-0.5 bg-accent/30 rounded-full"></div>` : ''}
        <div class="border ${isSub ? 'border-hairline bg-white' : 'border-zinc-300 bg-paper/80'} rounded-lg p-3">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-[11px] font-mono font-semibold text-ink">${isSub ? '↳ ' : ''}Clause #${cIdx + 1}${cl.id ? ' · ' + escapeHtml(cl.id) : ''}</span>
              ${relBadge}
              ${!isStructure ? `<span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 border border-hairline">${escapeHtml(cl.rule || 'clause')}</span>` : ''}
            </div>
            <button type="button" data-copy-oia-clause="${cIdx}"
              class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono border border-hairline bg-white hover:border-accent hover:text-accent text-muted transition-colors"
              title="Copy formatted Markdown block for oia-study-guild">
              ${uiLang === 'zh' ? '複製至 OIA' : 'Copy for OIA'}
            </button>
          </div>
          <div class="flex flex-wrap gap-2 items-center" dir="${isRtl && !isStructure ? 'rtl' : 'ltr'}">${chips}</div>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `${toolbarHtml}<div class="space-y-2.5">${html}</div>`;

  // Wire token click
  container.querySelectorAll('[data-clause-tok-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-clause-tok-idx'));
      if (!Number.isFinite(idx)) return;
      if (typeof onSelect === 'function') onSelect(idx);
      if ((isPreacher || isStructure) && typeof onInspect === 'function') {
        onInspect(idx);
      }
    });
  });

  // Wire Copy Outline (Markdown)
  const btnOutline = container.querySelector('[data-action="copy-outline"]');
  if (btnOutline) {
    btnOutline.addEventListener('click', async () => {
      const md = buildMarkdownOutline({ verseRef, clauses, tokens, lang, depth, salienceMap });
      const ok = await copyTextToClipboard(md);
      if (typeof onToast === 'function') {
        onToast(ok ? (uiLang === 'zh' ? '已複製結構大綱 (Markdown)' : 'Structural outline copied (Markdown)') : 'Copy failed', ok ? 'ok' : 'error');
      }
    });
  }

  // Wire per-clause Copy for OIA
  container.querySelectorAll('[data-copy-oia-clause]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const cIdx = Number(btn.getAttribute('data-copy-oia-clause'));
      const cl = enrichedClauses[cIdx];
      if (!cl) return;
      const md = buildOiaHandoff({ verseRef, clause: cl, tokens, lang });
      const ok = await copyTextToClipboard(md);
      if (typeof onToast === 'function') {
        onToast(ok ? (uiLang === 'zh' ? '已複製 OIA 觀察筆記' : 'Copied clause block for OIA') : 'Copy failed', ok ? 'ok' : 'error');
      }
    });
  });
}

// ============================================================================
// Non-Blocking Slide-Over Theological Inspection Drawer (Phase 2.3)
// ============================================================================
let drawerKeyHandlerBound = false;

export function closeTheologicalDrawer() {
  const drawer = document.getElementById('syntaxis-theology-drawer');
  if (!drawer) return;
  drawer.classList.add('translate-x-full', 'pointer-events-none');
  drawer.setAttribute('aria-hidden', 'true');
}

/**
 * Open the non-blocking right slide-over inspection drawer displaying:
 * Structural Function, Theological Stakes, Interpretive Fork, Homiletical Prompt,
 * Exegetical Guardrail (if triggered), and a "Copy for OIA" button.
 */
export function openTheologicalDrawer({
  verseRef = '',
  lang = 'grc',
  uiLang = 'en',
  token = {},
  clause = null,
  tokens = [],
  salience = null,
  taxonomyEntry = null,
  textbookRefsHtml = '',
  guardrails = [],
  onToast = null
}) {
  const drawer = document.getElementById('syntaxis-theology-drawer');
  const body = document.getElementById('syntaxis-drawer-body');
  const titleEl = document.getElementById('syntaxis-drawer-title');
  const subEl = document.getElementById('syntaxis-drawer-sub');
  const copyBtn = document.getElementById('syntaxis-drawer-copy-oia');
  const closeBtn = document.getElementById('syntaxis-drawer-close');
  if (!drawer || !body) return;

  if (closeBtn && !closeBtn.dataset.bound) {
    closeBtn.dataset.bound = '1';
    closeBtn.addEventListener('click', closeTheologicalDrawer);
  }
  if (!drawerKeyHandlerBound && typeof document !== 'undefined') {
    drawerKeyHandlerBound = true;
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeTheologicalDrawer();
    });
  }

  const isRtl = lang === 'hbo';
  if (titleEl) {
    titleEl.className = isRtl ? 'heb text-3xl font-bold text-white leading-tight' : 'font-greek text-2xl font-bold text-white leading-tight';
    titleEl.textContent = token.displayWord || token.gloss || 'Token';
  }
  if (subEl) {
    const parts = [verseRef, token.gloss ? `"${token.gloss}"` : '', token.lemma ? `lemma: ${token.lemma}` : ''].filter(Boolean);
    subEl.textContent = parts.join(' · ');
  }

  const fnName = taxonomyEntry?.name || taxonomyEntry?.en || taxonomyEntry?.label || (uiLang === 'zh' ? '句法功能觀察' : 'Clause Constituent');
  const fnDesc = taxonomyEntry?.key || taxonomyEntry?.desc || (uiLang === 'zh' ? '檢視此詞在子句結構中的角色與語氣。' : 'Inspect this token’s role within its MACULA clause hierarchy.');
  const stakes = taxonomyEntry?.theological_stakes || '';
  const fork = taxonomyEntry?.interpretive_fork || taxonomyEntry?.question || '';
  const prompt = taxonomyEntry?.homiletical_prompt || '';

  const badgeHtml = salience?.badge
    ? `<span class="inline-flex items-center text-[10px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${BADGE_TONES[salience.badgeTone] || BADGE_TONES.zinc}">${escapeHtml(salience.badge)}</span>`
    : '';

  const guardrailsHtml = (guardrails || []).map(g => `
    <div class="rounded-lg border border-amber-300 bg-amber-50 p-3.5 space-y-1.5">
      <div class="flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-amber-900">
        <span class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-amber-200 border border-amber-500 text-[10px]">!</span>
        <span>${uiLang === 'zh' ? '釋經謬誤防線' : 'Exegetical Guardrail'} · ${escapeHtml(g.title)}</span>
      </div>
      <p class="text-xs leading-relaxed text-amber-950">${escapeHtml(uiLang === 'zh' && g.warning_zh ? g.warning_zh : g.warning_en)}</p>
    </div>
  `).join('');

  body.innerHTML = `
    <div class="space-y-4">
      <!-- Structural Function -->
      <div class="rounded-lg border border-hairline bg-paper p-3.5 space-y-1.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-[10px] font-mono uppercase tracking-wider font-semibold text-accent">${uiLang === 'zh' ? '結構功能 (Structural Function)' : 'Structural Function'}</span>
          ${badgeHtml}
        </div>
        <div class="text-sm font-semibold text-ink">${escapeHtml(fnName)}</div>
        <p class="text-xs leading-relaxed text-muted">${escapeHtml(fnDesc)}</p>
        ${token.morphSummary ? `<div class="text-[11px] font-mono text-zinc-600 pt-1">${escapeHtml(token.morphSummary)}</div>` : ''}
        ${textbookRefsHtml ? `<div class="pt-1 flex flex-wrap gap-1">${textbookRefsHtml}</div>` : ''}
      </div>

      ${stakes ? `
      <!-- Theological Stakes -->
      <div class="rounded-lg border border-hairline bg-white p-3.5 space-y-1">
        <div class="text-[10px] font-mono uppercase tracking-wider font-semibold text-zinc-500">${uiLang === 'zh' ? '神學意涵 (Theological Stakes)' : 'Theological Stakes'}</div>
        <p class="text-xs leading-relaxed text-ink">${escapeHtml(stakes)}</p>
      </div>` : ''}

      ${fork ? `
      <!-- Interpretive Fork -->
      <div class="rounded-lg border border-blue-200 bg-blue-50/50 p-3.5 space-y-1">
        <div class="text-[10px] font-mono uppercase tracking-wider font-semibold text-blue-800">${uiLang === 'zh' ? '詮釋分歧點 (Interpretive Fork)' : 'Interpretive Fork'}</div>
        <p class="text-xs leading-relaxed text-blue-950">${escapeHtml(fork)}</p>
      </div>` : ''}

      ${prompt ? `
      <!-- Homiletical Prompt -->
      <div class="rounded-lg border border-orange-200 bg-accentSoft p-3.5 space-y-1">
        <div class="text-[10px] font-mono uppercase tracking-wider font-semibold text-accentDark">${uiLang === 'zh' ? '講道與應用提問 (Homiletical Prompt)' : 'Homiletical Prompt'}</div>
        <p class="text-xs leading-relaxed text-ink italic">${escapeHtml(prompt)}</p>
      </div>` : ''}

      ${guardrailsHtml}
    </div>
  `;

  if (copyBtn) {
    const oiaText = buildOiaHandoff({
      verseRef,
      clause,
      tokens,
      lang,
      token,
      salience,
      taxonomyEntry,
      guardrails
    });
    copyBtn.onclick = async () => {
      const ok = await copyTextToClipboard(oiaText);
      if (typeof onToast === 'function') {
        onToast(ok ? (uiLang === 'zh' ? '已複製 OIA 觀察筆記' : 'Copied to clipboard for OIA') : 'Copy failed', ok ? 'ok' : 'error');
      }
    };
  }

  drawer.classList.remove('translate-x-full', 'pointer-events-none');
  drawer.setAttribute('aria-hidden', 'false');
}
