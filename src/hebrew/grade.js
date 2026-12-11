/**
 * Pure Hebrew morphology & syntax grading engine (P1.1, P1.3, P3.2).
 * Accepts either OSHB or MACULA morphology when sources disagree.
 */
import {
  BINYAN_MAP, CONJ_MAP, PERSON_MAP, GENDER_MAP, NUMBER_MAP, STATE_MAP,
  PRON_TYPE_MAP, PART_TYPE_MAP, decodeOshbMorph
} from './morph.js';

export function evaluateWordWork(tok, decoded, ww, coach = null) {
  const altDecoded = tok?.sourcesDisagree && tok?.morphAlt ? decodeOshbMorph(tok.morphAlt) : null;
  const altCore = altDecoded ? altDecoded.core : null;

  const expectedSplits = new Set(decoded.splits);
  const userSplits = new Set(ww.splits || []);
  let splitOk = expectedSplits.size === userSplits.size && [...expectedSplits].every(x => userSplits.has(x));
  if (!splitOk && altDecoded) {
    const altSplits = new Set(altDecoded.splits);
    splitOk = altSplits.size === userSplits.size && [...altSplits].every(x => userSplits.has(x));
  }

  const core = decoded.core;
  const um = ww.morph || {};
  const activeCoach = coach || {};
  const fieldChecks = [];

  const matches = (userVal, primaryVal, altVal) => {
    if (userVal === primaryVal) return true;
    if (altCore && altVal && userVal === altVal) return true;
    return false;
  };

  // Check POS
  fieldChecks.push({
    field: 'POS',
    key: 'pos',
    ok: matches(um.pos, core.pos, altCore?.pos),
    expected: core.pos,
    altExpected: altCore?.pos && altCore.pos !== core.pos ? altCore.pos : '',
    got: um.pos || '—'
  });

  if (core.pos === 'V') {
    fieldChecks.push({
      field: 'Binyan',
      key: 'binyan',
      ok: matches(um.binyan, core.binyan, altCore?.binyan),
      expected: BINYAN_MAP[core.binyan] || core.binyan,
      rawExpected: core.binyan,
      rawGot: um.binyan || '',
      altExpected: altCore?.binyan && altCore.binyan !== core.binyan ? (BINYAN_MAP[altCore.binyan] || altCore.binyan) : '',
      got: BINYAN_MAP[um.binyan] || um.binyan || '—'
    });
    let conjOk = matches(um.conj, core.conj, altCore?.conj);
    if (!conjOk && activeCoach.disputedMorph && activeCoach.disputedMorph.some(dm => dm.includes(um.conj))) {
      conjOk = true;
    }
    fieldChecks.push({
      field: 'Conjugation',
      key: 'conjugation',
      ok: conjOk,
      expected: CONJ_MAP[core.conj] || core.conj,
      rawExpected: core.conj,
      rawGot: um.conj || '',
      altExpected: altCore?.conj && altCore.conj !== core.conj ? (CONJ_MAP[altCore.conj] || altCore.conj) : '',
      got: CONJ_MAP[um.conj] || um.conj || '—'
    });
    if (core.person) {
      fieldChecks.push({
        field: 'Person',
        key: 'pgn',
        ok: matches(um.person, core.person, altCore?.person),
        expected: PERSON_MAP[core.person],
        got: PERSON_MAP[um.person] || '—'
      });
    }
    if (core.gender) {
      fieldChecks.push({
        field: 'Gender',
        key: 'pgn',
        ok: matches(um.gender, core.gender, altCore?.gender),
        expected: GENDER_MAP[core.gender],
        got: GENDER_MAP[um.gender] || '—'
      });
    }
    if (core.number) {
      fieldChecks.push({
        field: 'Number',
        key: 'pgn',
        ok: matches(um.number, core.number, altCore?.number),
        expected: NUMBER_MAP[core.number],
        got: NUMBER_MAP[um.number] || '—'
      });
    }
    if (core.state) {
      fieldChecks.push({
        field: 'State',
        key: 'state',
        ok: matches(um.state, core.state, altCore?.state),
        expected: STATE_MAP[core.state],
        rawExpected: core.state,
        rawGot: um.state || '',
        got: STATE_MAP[um.state] || '—'
      });
    }
  } else if (core.pos === 'N' || core.pos === 'A') {
    if (core.gender) {
      fieldChecks.push({
        field: 'Gender',
        key: 'pgn',
        ok: matches(um.gender, core.gender, altCore?.gender),
        expected: GENDER_MAP[core.gender],
        got: GENDER_MAP[um.gender] || '—'
      });
    }
    if (core.number) {
      fieldChecks.push({
        field: 'Number',
        key: 'pgn',
        ok: matches(um.number, core.number, altCore?.number),
        expected: NUMBER_MAP[core.number],
        got: NUMBER_MAP[um.number] || '—'
      });
    }
    if (core.state) {
      fieldChecks.push({
        field: 'State',
        key: 'state',
        ok: matches(um.state, core.state, altCore?.state),
        expected: STATE_MAP[core.state],
        rawExpected: core.state,
        rawGot: um.state || '',
        got: STATE_MAP[um.state] || '—'
      });
    }
  } else if (core.pos === 'P') {
    if (core.sub) {
      fieldChecks.push({
        field: 'Type',
        key: 'pos',
        ok: matches(um.sub, core.sub, altCore?.sub),
        expected: PRON_TYPE_MAP[core.sub],
        got: PRON_TYPE_MAP[um.sub] || '—'
      });
    }
    if (core.person && core.person !== 'x') {
      fieldChecks.push({
        field: 'Person',
        key: 'pgn',
        ok: matches(um.person, core.person, altCore?.person),
        expected: PERSON_MAP[core.person],
        got: PERSON_MAP[um.person] || '—'
      });
    }
    if (core.gender && core.gender !== 'x') {
      fieldChecks.push({
        field: 'Gender',
        key: 'pgn',
        ok: matches(um.gender, core.gender, altCore?.gender),
        expected: GENDER_MAP[core.gender],
        got: GENDER_MAP[um.gender] || '—'
      });
    }
    if (core.number && core.number !== 'x') {
      fieldChecks.push({
        field: 'Number',
        key: 'pgn',
        ok: matches(um.number, core.number, altCore?.number),
        expected: NUMBER_MAP[core.number],
        got: NUMBER_MAP[um.number] || '—'
      });
    }
  } else if (core.pos === 'T' && core.sub) {
    fieldChecks.push({
      field: 'Type',
      key: 'pos',
      ok: matches(um.sub, core.sub, altCore?.sub),
      expected: PART_TYPE_MAP[core.sub],
      got: PART_TYPE_MAP[um.sub] || '—'
    });
  }

  const morphOk = fieldChecks.every(f => f.ok);

  // Syntax grading ONLY for checked / derived tiers (honesty rule)
  let syntaxMatch = null;
  const tier = activeCoach.tier || (activeCoach.provenance === 'checked' ? 'checked' : 'none');
  if ((tier === 'checked' || tier === 'derived') && ww.syntaxId) {
    syntaxMatch = (activeCoach.candidates || []).includes(ww.syntaxId);
  }

  return {
    splitOk,
    morphOk,
    allOk: splitOk && morphOk,
    fieldChecks,
    syntaxMatch,
    sourcesDisagree: Boolean(tok?.sourcesDisagree)
  };
}
