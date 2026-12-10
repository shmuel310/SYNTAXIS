# SYNTAXIS Syntax Suggestion Reliability Upgrade

This package implements all four phases and the Release Standard of the **SYNTAXIS Syntax Suggestion Reliability Plan** for `shmuel310/syntaxis`, grounded in Greek grammar references from `[Lang] Advance Greek` (Stanley E. Porter, *Idioms of the Greek New Testament*, 1992; Porter, *New Testament Theology and the Greek Language*, 2022; Constantine R. Campbell, *Basics of Verbal Aspect in Biblical Greek*, 2018; Steve E. Runge, *Discourse Grammar of the Greek New Testament*; Daniel B. Wallace, *GGBB*, 1996; Köstenberger, Merkle & Plummer, *Going Deeper*, 2020).

## Contents

- `index.html` — Updated single-file SYNTAXIS Greek Morphosyntax Workbench (65 built-in OpenGNT v3.3 verses including Matt 5:18, John 3:16, John 6:37, and 1 John 4:8; v2.0 deterministic syntax engine; three-tier trust badges; honest comparison without grading guesses; null-safe morph charts; separate-row CSV export; Report Suggestion modal; MACULA 1 John 4:8 clause trial).
- `engine/syntax-engine.js` — Standalone UMD module of the v2.0 syntax engine for browser & Node.js testing.
- `data/reference_set.json` — 369-word gold reference benchmark (213 `dev`, 156 `unseen`, 25 `disputed`) across Gospels, Acts, Paul, General Epistles, and Revelation.
- `data/extracted_verses.json` — 23 authentic OpenGNT v3.3 verses (396 tokens) used by the evaluation harness.
- `scripts/evaluate_syntax.js` — One-command benchmark & regression harness (`node scripts/evaluate_syntax.js`).
- `scripts/verify_index_html.js` — Automated syntax, static invariant, and sandboxed runtime verification for `index.html`.
- `scripts/trial_macula_alignment.py` — Phase 4 MACULA Greek Nestle 1904 Lowfat XML alignment trial on 1 John (2,132 / 2,140 tokens matched, 99.63%, strictly by reference + normalized Greek form).
- `data/macula_1john_aligned.json` & `data/macula_1john_unmatched.log` — Aligned 1 John clause/role data and logged NA28 vs. Nestle 1904 textual variant mismatches.

## Quick Verification

```bash
node scripts/evaluate_syntax.js
node scripts/verify_index_html.js
```

## Attribution & Pinned Versions

- **OpenGNT v3.3** (NA28-equivalent, CC BY-SA 4.0): `https://github.com/eliranwong/OpenGNT`
- **MACULA Greek Nestle 1904 Lowfat XML** (CC BY 4.0): `https://github.com/Clear-Bible/macula-greek`
