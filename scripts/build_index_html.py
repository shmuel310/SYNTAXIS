#!/usr/bin/env python3
"""
Build the updated SYNTAXIS single-file index.html integrating:
- Phase 1: Three-tier trust statuses (Checked / Rule-based guess / No suggestion),
           Syntax Match ONLY on checked words, null-safe chart & feedback,
           separate CSV rows (never filling blank student answers), Report Suggestion modal.
- Phase 3: Verified v2.0 deterministic syntax engine (engine/syntax-engine.js)
           passing all 5 known problems + 100% unseen single-answer accuracy.
- Phase 4: Embedded MACULA Greek Nestle 1904 trial clause data for 1 John 4:8 + attribution.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ORIG_HTML = ROOT.parent / "syntaxis_work" / "SYNTAXIS-d474ab188263fa9dcdaa93f4404bdcb9b10218d2" / "index.html"
ENGINE_JS = ROOT / "engine" / "syntax-engine.js"
EXTRACTED_JSON = ROOT / "data" / "extracted_verses.json"
MACULA_JSON = ROOT / "data" / "macula_1john_aligned.json"
OUT_HTML = ROOT / "index.html"

html = ORIG_HTML.read_text(encoding="utf-8")
engine_src = ENGINE_JS.read_text(encoding="utf-8")
extracted = json.loads(EXTRACTED_JSON.read_text(encoding="utf-8"))
macula = json.loads(MACULA_JSON.read_text(encoding="utf-8"))

# 1. Inject the 4 known-problem verses into OPENGNT_BUILTIN.builtin_verses
m_builtin = re.search(r'(const OPENGNT_BUILTIN = )(\{.*?\});', html)
assert m_builtin, "OPENGNT_BUILTIN not found"
builtin_obj = json.loads(m_builtin.group(2))
for vkey in ["40:5:18", "43:3:16", "43:6:37", "62:4:8"]:
    if vkey not in builtin_obj["builtin_verses"]:
        builtin_obj["builtin_verses"][vkey] = extracted["verses"][vkey]

# Also embed compact MACULA 1 John 4:8 trial clause data right after OPENGNT_BUILTIN
macula_trial = {}
if "verses" in macula and "62:4:8" in macula["verses"]:
    macula_trial["62:4:8"] = macula["verses"]["62:4:8"]

replacement_builtin = (
    m_builtin.group(1)
    + json.dumps(builtin_obj, ensure_ascii=False, separators=(",", ":"))
    + ";\n    const MACULA_CLAUSE_TRIAL = "
    + json.dumps(macula_trial, ensure_ascii=False, separators=(",", ":"))
    + ";"
)
html = html[:m_builtin.start()] + replacement_builtin + html[m_builtin.end():]

# 2. Extract the inner body of engine/syntax-engine.js (strip UMD wrapper)
start_marker = "  const SYNTAX_TAXONOMY = {"
end_marker = "  return {"
i_start = engine_src.index(start_marker)
i_end = engine_src.rindex(end_marker)
engine_body = engine_src[i_start:i_end].rstrip()

# Splice into index.html replacing SYNTAX_TAXONOMY ... end of suggestSyntaxForToken
old_eng_start = html.index("    const SYNTAX_TAXONOMY = {")
old_eng_end = html.index("    // =========================================================================\n    // 7. STATE & FULL OPENGNT DATABASE ENGINE")
html = (
    html[:old_eng_start]
    + "    // =========================================================================\n"
    + "    // 3-6. VERIFIED SYNTAX TAXONOMY, CURATED CHECKED ENTRIES & v2.0 ENGINE\n"
    + "    // =========================================================================\n"
    + engine_body
    + "\n\n"
    + html[old_eng_end:]
)

# 3. Update Footer Attribution & Add Report Suggestion Modal
old_footer = """      <div>
        Greek Text &amp; Morphology: <a href="https://github.com/eliranwong/OpenGNT" target="_blank" rel="noopener noreferrer" class="underline hover:text-accent">Open Greek New Testament (OpenGNT v3.3, CC BY-SA 4.0)</a> · 100% Client-Side Deterministic Engine (Zero AI Credits).
      </div>
      <div class="font-mono text-[11px]">
        Textbooks: Köstenberger, Merkle &amp; Plummer, <em>Going Deeper</em> (Rev. 2020) · Wallace, <em>GGBB</em> (1996)
      </div>"""

new_footer = """      <div>
        Greek Text: <a href="https://github.com/eliranwong/OpenGNT" target="_blank" rel="noopener noreferrer" class="underline hover:text-accent">OpenGNT v3.3 (CC BY-SA 4.0)</a> · Clause Trial: <a href="https://github.com/Clear-Bible/macula-greek" target="_blank" rel="noopener noreferrer" class="underline hover:text-accent">MACULA Greek Nestle 1904 (CC BY 4.0)</a> · 100% Client-Side Deterministic Engine.
      </div>
      <div class="font-mono text-[11px]">
        References: Köstenberger, Merkle &amp; Plummer, <em>Going Deeper</em> (2020) · Wallace, <em>GGBB</em> (1996) · Porter, <em>Idioms</em> (1992)
      </div>"""
assert old_footer in html, "old_footer not found"
html = html.replace(old_footer, new_footer, 1)

# Add Report Suggestion Modal right before TOAST CONTAINER
report_modal_html = """  <!-- REPORT SUGGESTION MODAL -->
  <div id="reportModal" class="hidden fixed inset-0 z-50 bg-zinc-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
    <div class="bg-white border border-hairline rounded-xl max-w-lg w-full shadow-xl overflow-hidden">
      <div class="px-5 py-3.5 border-b border-hairline flex items-center justify-between bg-zinc-50">
        <div>
          <h3 class="font-serif text-xl text-ink">Report Syntax Suggestion</h3>
          <p class="text-xs text-muted">Pre-filled with verse, Greek token, RMAC, and rule ID</p>
        </div>
        <button id="btnCloseReportModal" type="button" class="p-1.5 rounded-md hover:bg-zinc-200 text-muted hover:text-ink">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>
      <div class="p-5 space-y-3">
        <textarea id="reportPayloadBox" rows="8" readonly class="w-full font-mono text-xs bg-paper border border-hairline rounded-md p-3 text-ink focus:outline-none"></textarea>
        <div class="flex flex-wrap items-center justify-end gap-2">
          <button id="btnCopyReport" type="button" class="px-3.5 py-2 rounded-md border border-hairline bg-white hover:bg-zinc-50 text-xs font-medium text-ink">Copy Report</button>
          <a id="btnGithubIssue" href="#" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-md bg-accent hover:bg-accentDark text-white text-xs font-medium">Open GitHub Issue</a>
        </div>
      </div>
    </div>
  </div>

  <!-- TOAST CONTAINER -->"""
assert "  <!-- TOAST CONTAINER -->" in html
html = html.replace("  <!-- TOAST CONTAINER -->", report_modal_html, 1)

# 4. Replace renderAnswerFeedback with Phase 1 Three-Tier Honest Feedback + Report Button
old_fb_start = html.index("    function renderAnswerFeedback(tok, wState, tokens) {")
old_fb_end = html.index("    // =========================================================================\n    // 12. RENDER WORKSPACE")

new_fb = """    function getVerseClauseData(b = state.book, c = state.chapter, v = state.verse) {
      const k = `${b}:${c}:${v}`;
      return (typeof MACULA_CLAUSE_TRIAL !== 'undefined' && MACULA_CLAUSE_TRIAL[k]) ? MACULA_CLAUSE_TRIAL[k] : null;
    }

    function getSuggestionFor(tokens, idx) {
      return suggestSyntaxForToken(tokens, idx, state.book, state.chapter, state.verse, {
        clauseData: getVerseClauseData(state.book, state.chapter, state.verse)
      });
    }

    function formatSuggestionStatus(sug) {
      if (!sug) return state.lang === 'zh' ? '無建議' : 'No suggestion';
      if (sug.status === 'checked') return state.lang === 'zh' ? '已審核 (Checked)' : 'Checked';
      if (sug.mode === 'options') return state.lang === 'zh' ? '規則推測（僅列選項）' : 'Rule-based guess (options)';
      return state.lang === 'zh' ? '規則推測' : 'Rule-based guess';
    }

    function formatSuggestionShort(sug) {
      if (!sug) return state.lang === 'zh' ? '無建議' : 'No suggestion';
      if (sug.mode === 'single' && sug.primary) {
        return state.lang === 'zh' ? `${sug.primary.name} (${sug.primary.zh})` : sug.primary.name;
      }
      if (sug.mode === 'options' && sug.options && sug.options.length) {
        const prefix = state.lang === 'zh' ? '候選：' : 'Options: ';
        return prefix + sug.options.slice(0, 3).map(o => o.name).join(' / ') + (sug.options.length > 3 ? ' …' : '');
      }
      return state.lang === 'zh' ? '無建議' : 'No suggestion';
    }

    function openReportModal(tok, sug, wState) {
      const bookObj = NT_BOOKS.find(b => b.id === state.book);
      const refStr = `${bookObj ? bookObj.en : state.book} ${state.chapter}:${state.verse}`;
      const statusStr = !sug ? 'No suggestion' : (sug.status === 'checked' ? 'Checked' : (sug.mode === 'options' ? 'Rule-based guess (options)' : 'Rule-based guess'));
      const sugStr = !sug ? 'None' : (sug.primary ? `${sug.primary.id} (${sug.primary.name})` : (sug.options || []).map(o => o.id).join(', '));
      const studentStr = wState && wState.syntaxUse && SYNTAX_BY_ID[wState.syntaxUse] ? `${wState.syntaxUse} (${SYNTAX_BY_ID[wState.syntaxUse].name})` : '(blank)';
      const ruleId = sug ? (sug.ruleId || 'unknown') : 'none';
      const reportText = [
        `Passage: ${refStr} (token #${tok.idx + 1}, index ${tok.idx})`,
        `Word: ${tok.word} | Lemma: ${tok.lemma} | RMAC: ${tok.rmac}`,
        `Status: ${statusStr}`,
        `Rule ID: ${ruleId}`,
        `App Suggestion: ${sugStr}`,
        `Student Selection: ${studentStr}`,
        `Expected Usage & Reason: `
      ].join('\\n');

      const box = document.getElementById('reportPayloadBox');
      const ghLink = document.getElementById('btnGithubIssue');
      if (box) box.value = reportText;
      if (ghLink) {
        const title = encodeURIComponent(`[Syntax Report] ${refStr} — ${tok.word} (${ruleId})`);
        const body = encodeURIComponent(reportText);
        ghLink.href = `https://github.com/shmuel310/syntaxis/issues/new?title=${title}&body=${body}`;
      }
      const modal = document.getElementById('reportModal');
      if (modal) modal.classList.remove('hidden');
    }

    function renderAnswerFeedback(tok, wState, tokens) {
      const box = document.getElementById('answerFeedbackBox');
      if (!wState.checked && !wState.revealed && !state.revealAll) {
        box.classList.add('hidden');
        return;
      }
      box.classList.remove('hidden');

      const evalRes = evaluateMorphMatch(wState, tok.morph);
      const sug = getSuggestionFor(tokens, tok.idx);
      const studentObj = wState.syntaxUse && SYNTAX_BY_ID[wState.syntaxUse] ? SYNTAX_BY_ID[wState.syntaxUse] : null;

      const fieldLabels = { pos: 'POS', tense: 'Tense', mood: 'Mood', voice: 'Voice', caseVal: 'Case', gender: 'Gender', number: 'Number', person: 'Person' };
      const pills = Object.entries(evalRes.details).map(([f, ok]) => {
        const cls = ok ? 'match-ok' : 'match-err';
        return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-mono ${cls}">${fieldLabels[f]}: ${tok.morph[f]}</span>`;
      }).join('');

      // Three-tier trust badge (Phase 1)
      let trustBadgeHtml = '';
      if (!sug) {
        trustBadgeHtml = `<span class="px-2 py-0.5 rounded text-[11px] font-mono bg-zinc-100 text-zinc-700 border border-zinc-300">No suggestion</span>`;
      } else if (sug.status === 'checked') {
        trustBadgeHtml = `<span class="px-2 py-0.5 rounded text-[11px] font-mono match-ok border">Checked${sug.disputed ? ' · Disputed' : ''}</span>`;
      } else {
        trustBadgeHtml = `<span class="px-2 py-0.5 rounded text-[11px] font-mono match-warn border">${sug.mode === 'options' ? 'Rule-based guess (options)' : 'Rule-based guess'}</span>`;
      }

      // Phase 1 rule: Show "Syntax Match" ONLY for checked words!
      let comparisonHtml = '';
      if (sug && sug.status === 'checked' && studentObj) {
        const isMatch = sug.primary && (studentObj.id === sug.primary.id || (sug.alts || []).some(a => a.id === studentObj.id));
        comparisonHtml = isMatch
          ? `<span class="px-2 py-0.5 rounded text-[11px] font-mono match-ok border">Syntax Match</span>`
          : `<span class="px-2 py-0.5 rounded text-[11px] font-mono match-warn border">Compare with Checked</span>`;
      } else if (studentObj) {
        comparisonHtml = `<span class="px-2 py-0.5 rounded text-[11px] font-mono bg-zinc-100 text-zinc-700 border border-zinc-200">Unchecked comparison</span>`;
      }

      // Build syntax card body based on 3 tiers
      let syntaxCardHtml = '';
      let locatorCardHtml = '';

      if (!sug) {
        syntaxCardHtml = `
          <div class="bg-white border border-hairline rounded-md p-3 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-[11px] font-mono uppercase tracking-wider text-muted font-semibold">Syntactical Usage</span>
                ${trustBadgeHtml}
              </div>
              <button id="btnReportSuggestion" type="button" class="text-[11px] font-mono text-muted hover:text-accent underline">Report</button>
            </div>
            ${studentObj ? `<div class="text-xs text-ink"><strong>Your Selection:</strong> ${studentObj.name} <span class="text-muted">(${studentObj.zh})</span></div>` : ''}
            <p class="text-xs text-muted leading-relaxed">No rule applies cleanly to this token without risking a misleading guess. Consult clause context and your grammar reference.</p>
          </div>`;
      } else if (sug.mode === 'options') {
        const optPills = (sug.options || []).map(o => `<span class="inline-block bg-paper border border-hairline rounded px-2 py-0.5 text-xs text-ink mr-1 mt-1">${o.name} <span class="text-[10px] text-muted">(${o.zh})</span></span>`).join('');
        syntaxCardHtml = `
          <div class="bg-white border border-amber-300/70 rounded-md p-3 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-[11px] font-mono uppercase tracking-wider text-amber-800 font-semibold">Candidate Options (Form Ambiguous)</span>
                ${trustBadgeHtml}
              </div>
              <div class="flex items-center gap-2">
                ${comparisonHtml}
                <button id="btnReportSuggestion" type="button" class="text-[11px] font-mono text-muted hover:text-accent underline">Report</button>
              </div>
            </div>
            ${studentObj ? `<div class="text-xs text-ink bg-zinc-50 border border-hairline rounded px-2.5 py-1.5"><strong>Your Selection:</strong> ${studentObj.name} <span class="text-muted">(not graded — compare against candidates below)</span></div>` : ''}
            <div class="flex flex-wrap">${optPills}</div>
            <p class="text-xs text-muted leading-relaxed">${sug.rationale}</p>
            ${sug.diagnosticQuestion ? `<p class="text-xs text-ink bg-amber-50/70 border border-amber-200 rounded px-2.5 py-1.5"><strong class="font-medium">Diagnostic Question:</strong> ${sug.diagnosticQuestion}</p>` : ''}
            <div class="text-[10px] font-mono text-muted">Rule: ${sug.ruleId}</div>
          </div>`;
        locatorCardHtml = `
          <div class="bg-accentSoft/70 border border-accent/20 rounded-md p-3 space-y-1">
            <div class="text-[11px] font-mono uppercase tracking-wider text-accentDark font-semibold flex items-center gap-1.5">
              <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
              Textbook Revision Locators
            </div>
            <div class="text-xs text-ink font-medium font-mono">${sug.textbookRef}</div>
          </div>`;
      } else {
        const prim = sug.primary;
        const altsHtml = (sug.alts && sug.alts.length)
          ? `<div class="mt-1 text-xs text-muted"><span class="font-medium text-ink">Acceptable / Alternative Options:</span> ${sug.alts.map(a => `<span class="inline-block bg-paper border border-hairline rounded px-1.5 py-0.5 mr-1 mt-0.5">${a.name}</span>`).join('')}</div>`
          : '';
        const counterHtml = (sug.counterexamples && sug.counterexamples.length)
          ? `<div class="text-[11px] text-muted"><strong class="font-medium text-ink">Watch for Counterexamples:</strong> ${sug.counterexamples.join(' ')}</div>`
          : '';
        syntaxCardHtml = `
          <div class="bg-white border ${sug.status === 'checked' ? 'border-emerald-300' : 'border-accent/25'} rounded-md p-3 space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-[11px] font-mono uppercase tracking-wider ${sug.status === 'checked' ? 'text-emerald-800' : 'text-accent'} font-semibold">${sug.status === 'checked' ? 'Checked Syntactical Usage' : 'Rule-based Syntax Guess'}</span>
                ${trustBadgeHtml}
              </div>
              <div class="flex items-center gap-2">
                ${comparisonHtml}
                <button id="btnReportSuggestion" type="button" class="text-[11px] font-mono text-muted hover:text-accent underline">Report</button>
              </div>
            </div>
            ${studentObj && sug.status !== 'checked' ? `<div class="text-xs text-ink bg-zinc-50 border border-hairline rounded px-2.5 py-1.5"><strong>Your Selection:</strong> ${studentObj.name} <span class="text-muted">(rule-based guesses are not graded)</span></div>` : ''}
            <div class="text-sm font-semibold text-ink">${prim.name} <span class="text-xs font-normal text-muted">(${prim.zh})</span></div>
            <p class="text-xs text-muted leading-relaxed">${sug.rationale}</p>
            <p class="text-xs text-ink/90"><strong class="font-medium">Diagnostic Key:</strong> ${prim.key}</p>
            ${counterHtml}
            ${altsHtml}
            <div class="text-[10px] font-mono text-muted">Rule: ${sug.ruleId}${sug.reviewer ? ` · Reviewer: ${sug.reviewer}` : ''}</div>
          </div>`;
        locatorCardHtml = `
          <div class="bg-accentSoft/70 border border-accent/20 rounded-md p-3 space-y-1">
            <div class="text-[11px] font-mono uppercase tracking-wider text-accentDark font-semibold flex items-center gap-1.5">
              <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
              Textbook Revision Locators
            </div>
            <div class="text-xs text-ink font-medium">${sug.textbookRef}</div>
          </div>`;
      }

      box.innerHTML = `
        <div class="flex items-center justify-between gap-2 pb-2 border-b border-hairline">
          <div class="flex items-center gap-2">
            <span class="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-zinc-900 text-white">${tok.rmac}</span>
            <span class="text-xs font-medium text-ink">Gloss: <em>${tok.gloss || tok.itGloss}</em></span>
          </div>
          <span class="text-xs font-mono ${evalRes.allOk ? 'text-emerald-700 font-semibold' : 'text-accent font-semibold'}">${evalRes.correct}/${evalRes.total} Morph</span>
        </div>

        <div class="flex flex-wrap gap-1.5">${pills}</div>
        ${syntaxCardHtml}
        ${locatorCardHtml}
      `;

      const repBtn = document.getElementById('btnReportSuggestion');
      if (repBtn) repBtn.addEventListener('click', () => openReportModal(tok, sug, wState));
      lucide.createIcons();
    }

"""
html = html[:old_fb_start] + new_fb + html[old_fb_end:]

# 5. Update renderMorphChart (both vertical & horizontal) to be 100% null-safe & options-safe
old_vert = """          const sug = suggestSyntaxForToken(tokens, tok.idx, state.book, state.chapter, state.verse);
          const m = showAns ? tok.morph : ws;
          const syntaxTxt = showAns
            ? `${sug.primary.name}`
            : (ws.syntaxUse && SYNTAX_BY_ID[ws.syntaxUse] ? SYNTAX_BY_ID[ws.syntaxUse].name : '-');
          const glossTxt = (!state.quizMode || showAns || ws.checked) ? (tok.gloss || tok.itGloss) : '•••';

          return `
            <tr data-word-idx="${tok.idx}" class="cursor-pointer border-b border-hairline hover:bg-orange-50/40 ${isSelected ? 'bg-accentSoft' : ''}">
              <td class="px-3 py-2.5 font-greek text-lg font-bold text-ink whitespace-nowrap">${tok.pmPre}${tok.word}${tok.pmPost}</td>
              <td class="px-3 py-2.5 font-greek text-sm text-muted">${tok.lemma}</td>
              <td class="px-3 py-2.5 text-xs text-muted">${glossTxt}</td>
              <td class="px-3 py-2.5 font-mono text-xs">${m.pos || '-'}</td>
              <td class="px-3 py-2.5 font-mono text-[11px] text-muted">${[m.tense, m.mood, m.voice, m.caseVal, m.gender, m.number, m.person].filter(x => x && x !== '-').join(' · ') || '-'}</td>
              <td class="px-3 py-2.5 text-xs font-medium text-accentDark">${syntaxTxt === '-' ? '-' : syntaxTxt}</td>
              <td class="px-3 py-2.5 font-mono text-[11px] text-muted whitespace-nowrap">${showAns ? `${sug.primary.gd.split('(')[0].trim()} · W ${sug.primary.gg}` : '-'}</td>
            </tr>`;"""

new_vert = """          const sug = getSuggestionFor(tokens, tok.idx);
          const m = showAns ? tok.morph : ws;
          const syntaxTxt = showAns
            ? `${formatSuggestionShort(sug)} <span class="text-[10px] font-mono text-muted">[${formatSuggestionStatus(sug)}]</span>`
            : (ws.syntaxUse && SYNTAX_BY_ID[ws.syntaxUse] ? SYNTAX_BY_ID[ws.syntaxUse].name : '-');
          const locTxt = (showAns && sug && sug.textbookRef) ? sug.textbookRef : '-';
          const glossTxt = (!state.quizMode || showAns || ws.checked) ? (tok.gloss || tok.itGloss) : '•••';

          return `
            <tr data-word-idx="${tok.idx}" class="cursor-pointer border-b border-hairline hover:bg-orange-50/40 ${isSelected ? 'bg-accentSoft' : ''}">
              <td class="px-3 py-2.5 font-greek text-lg font-bold text-ink whitespace-nowrap">${tok.pmPre}${tok.word}${tok.pmPost}</td>
              <td class="px-3 py-2.5 font-greek text-sm text-muted">${tok.lemma}</td>
              <td class="px-3 py-2.5 text-xs text-muted">${glossTxt}</td>
              <td class="px-3 py-2.5 font-mono text-xs">${m.pos || '-'}</td>
              <td class="px-3 py-2.5 font-mono text-[11px] text-muted">${[m.tense, m.mood, m.voice, m.caseVal, m.gender, m.number, m.person].filter(x => x && x !== '-').join(' · ') || '-'}</td>
              <td class="px-3 py-2.5 text-xs font-medium text-accentDark">${syntaxTxt === '-' ? '-' : syntaxTxt}</td>
              <td class="px-3 py-2.5 font-mono text-[11px] text-muted">${locTxt}</td>
            </tr>`;"""
assert old_vert in html, "old_vert not found"
html = html.replace(old_vert, new_vert, 1)

old_horiz = """          {
            key: 'syntax', label: t.rowSyntax, render: (tok, ws, showAns, sug) => {
              if (showAns) {
                return `<div class="text-xs font-semibold text-accentDark leading-snug">${sug.primary.name}</div><div class="text-[10px] text-muted mt-0.5">${sug.primary.zh}</div>`;
              }
              if (ws.syntaxUse && SYNTAX_BY_ID[ws.syntaxUse]) {
                return `<div class="text-xs font-medium text-ink leading-snug">${SYNTAX_BY_ID[ws.syntaxUse].name}</div>`;
              }
              return `<span class="text-xs text-zinc-300">-</span>`;
            }
          },
          {
            key: 'locator', label: t.rowLocator, render: (tok, ws, showAns, sug) => {
              if (!showAns && !ws.checked) return `<span class="text-xs text-zinc-300">-</span>`;
              return `<div class="font-mono text-[10px] text-accentDark leading-snug">${sug.primary.gd.split('(')[0].trim()}</div><div class="font-mono text-[10px] text-muted">Wallace ${sug.primary.gg}</div>`;
            }
          }"""

new_horiz = """          {
            key: 'syntax', label: t.rowSyntax, render: (tok, ws, showAns, sug) => {
              if (showAns) {
                if (!sug) {
                  return `<span class="text-[11px] font-mono text-zinc-400">No suggestion</span>`;
                }
                const badgeCls = sug.status === 'checked' ? 'text-emerald-700' : 'text-amber-700';
                return `<div class="text-xs font-semibold text-accentDark leading-snug">${formatSuggestionShort(sug)}</div><div class="text-[10px] font-mono ${badgeCls} mt-0.5">${formatSuggestionStatus(sug)}</div>`;
              }
              if (ws.syntaxUse && SYNTAX_BY_ID[ws.syntaxUse]) {
                return `<div class="text-xs font-medium text-ink leading-snug">${SYNTAX_BY_ID[ws.syntaxUse].name}</div>`;
              }
              return `<span class="text-xs text-zinc-300">-</span>`;
            }
          },
          {
            key: 'locator', label: t.rowLocator, render: (tok, ws, showAns, sug) => {
              if (!showAns && !ws.checked) return `<span class="text-xs text-zinc-300">-</span>`;
              if (!sug || !sug.textbookRef) return `<span class="text-xs text-zinc-300">-</span>`;
              return `<div class="font-mono text-[10px] text-accentDark leading-snug">${sug.textbookRef}</div>`;
            }
          }"""
assert old_horiz in html, "old_horiz not found"
html = html.replace(old_horiz, new_horiz, 1)

old_horiz_call = "const sug = (r.key === 'syntax' || r.key === 'locator') ? suggestSyntaxForToken(tokens, tok.idx, state.book, state.chapter, state.verse) : null;"
new_horiz_call = "const sug = (r.key === 'syntax' || r.key === 'locator') ? getSuggestionFor(tokens, tok.idx) : null;"
assert old_horiz_call in html, "old_horiz_call not found"
html = html.replace(old_horiz_call, new_horiz_call, 1)

# 6. Update exportMorphCsv (Phase 1: separate Student vs App Suggestion vs Status vs Locator rows; never fill blank student answers!)
old_csv = """        ['Syntactical use', ...tokens.map(t => {
          const ws = getWordWork(t.idx);
          if (ws.syntaxUse && SYNTAX_BY_ID[ws.syntaxUse]) return SYNTAX_BY_ID[ws.syntaxUse].name;
          return suggestSyntaxForToken(tokens, t.idx, state.book, state.chapter, state.verse).primary.name;
        })],
        ['Textbook Locator', ...tokens.map(t => {
          const sug = suggestSyntaxForToken(tokens, t.idx, state.book, state.chapter, state.verse);
          return `${sug.primary.gd} | Wallace ${sug.primary.gg}`;
        })],"""

new_csv = """        ['Student Syntactical Use', ...tokens.map(t => {
          const ws = getWordWork(t.idx);
          return (ws.syntaxUse && SYNTAX_BY_ID[ws.syntaxUse]) ? SYNTAX_BY_ID[ws.syntaxUse].name : '';
        })],
        ['App Syntax Suggestion', ...tokens.map(t => {
          const sug = getSuggestionFor(tokens, t.idx);
          if (!sug) return '';
          if (sug.mode === 'single' && sug.primary) return sug.primary.name;
          if (sug.mode === 'options' && sug.options) return 'Options: ' + sug.options.map(o => o.name).join('; ');
          return '';
        })],
        ['Suggestion Status', ...tokens.map(t => {
          const sug = getSuggestionFor(tokens, t.idx);
          if (!sug) return 'No suggestion';
          if (sug.status === 'checked') return sug.disputed ? 'Checked (Disputed)' : 'Checked';
          return sug.mode === 'options' ? 'Rule-based guess (options)' : 'Rule-based guess';
        })],
        ['Textbook Locator', ...tokens.map(t => {
          const sug = getSuggestionFor(tokens, t.idx);
          return (sug && sug.textbookRef) ? sug.textbookRef : '';
        })],"""
assert old_csv in html, "old_csv not found"
html = html.replace(old_csv, new_csv, 1)

# 7. Wire Report Modal events right before closing of IIFE
close_marker = "    // Boot\n    initSelectors();"
report_events_js = """    // Report Suggestion Modal wiring
    const btnCloseRep = document.getElementById('btnCloseReportModal');
    const repModal = document.getElementById('reportModal');
    const btnCopyRep = document.getElementById('btnCopyReport');
    if (btnCloseRep && repModal) {
      btnCloseRep.addEventListener('click', () => repModal.classList.add('hidden'));
      repModal.addEventListener('click', (e) => { if (e.target === repModal) repModal.classList.add('hidden'); });
    }
    if (btnCopyRep) {
      btnCopyRep.addEventListener('click', async () => {
        const box = document.getElementById('reportPayloadBox');
        if (!box) return;
        try {
          await navigator.clipboard.writeText(box.value);
          showToast('Copied syntax suggestion report to clipboard.');
        } catch (e) {
          box.select();
          document.execCommand('copy');
          showToast('Copied syntax suggestion report.');
        }
      });
    }

    // Boot
    initSelectors();"""
assert close_marker in html, "init() marker not found"
html = html.replace(close_marker, report_events_js, 1)

OUT_HTML.write_text(html, encoding="utf-8")
print(f"Successfully built {OUT_HTML} ({len(html):,} bytes, {len(builtin_obj['builtin_verses'])} built-in verses)")
