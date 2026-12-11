/**
 * Pure Greek RMAC morphology decoder and NT book metadata (P1.1, P1.3).
 */
    const NT_BOOKS = [
      { id: 40, en: 'Matthew', zh: '馬太福音', abbr: 'Matt' },
      { id: 41, en: 'Mark', zh: '馬可福音', abbr: 'Mark' },
      { id: 42, en: 'Luke', zh: '路加福音', abbr: 'Luke' },
      { id: 43, en: 'John', zh: '約翰福音', abbr: 'John' },
      { id: 44, en: 'Acts', zh: '使徒行傳', abbr: 'Acts' },
      { id: 45, en: 'Romans', zh: '羅馬書', abbr: 'Rom' },
      { id: 46, en: '1 Corinthians', zh: '哥林多前書', abbr: '1 Cor' },
      { id: 47, en: '2 Corinthians', zh: '哥林多後書', abbr: '2 Cor' },
      { id: 48, en: 'Galatians', zh: '加拉太書', abbr: 'Gal' },
      { id: 49, en: 'Ephesians', zh: '以弗所書', abbr: 'Eph' },
      { id: 50, en: 'Philippians', zh: '腓立比書', abbr: 'Phil' },
      { id: 51, en: 'Colossians', zh: '歌羅西書', abbr: 'Col' },
      { id: 52, en: '1 Thessalonians', zh: '帖撒羅尼迦前書', abbr: '1 Thess' },
      { id: 53, en: '2 Thessalonians', zh: '帖撒羅尼迦後書', abbr: '2 Thess' },
      { id: 54, en: '1 Timothy', zh: '提摩太前書', abbr: '1 Tim' },
      { id: 55, en: '2 Timothy', zh: '提摩太後書', abbr: '2 Tim' },
      { id: 56, en: 'Titus', zh: '提多書', abbr: 'Titus' },
      { id: 57, en: 'Philemon', zh: '腓利門書', abbr: 'Phlm' },
      { id: 58, en: 'Hebrews', zh: '希伯來書', abbr: 'Heb' },
      { id: 59, en: 'James', zh: '雅各書', abbr: 'Jas' },
      { id: 60, en: '1 Peter', zh: '彼得前書', abbr: '1 Pet' },
      { id: 61, en: '2 Peter', zh: '彼得後書', abbr: '2 Pet' },
      { id: 62, en: '1 John', zh: '約翰一書', abbr: '1 John' },
      { id: 63, en: '2 John', zh: '約翰二書', abbr: '2 John' },
      { id: 64, en: '3 John', zh: '約翰三書', abbr: '3 John' },
      { id: 65, en: 'Jude', zh: '猶大書', abbr: 'Jude' },
      { id: 66, en: 'Revelation', zh: '啟示錄', abbr: 'Rev' }
    ];

    // =========================================================================
    // 2. BILINGUAL UI DICTIONARY (EN / 繁體中文)

export { NT_BOOKS };

  const POS_MAP = {
    N: 'Noun', V: 'Verb', T: 'Article', A: 'Adjective',
    P: 'Pronoun', R: 'Pronoun', D: 'Pronoun', I: 'Pronoun', X: 'Pronoun',
    F: 'Pronoun', C: 'Pronoun', S: 'Pronoun', K: 'Pronoun', Q: 'Pronoun',
    PREP: 'Preposition', CONJ: 'Conjunction', ADV: 'Adverb',
    PRT: 'Particle', INJ: 'Interjection', HEB: 'Indeclinable (Hebrew)', ARAM: 'Indeclinable (Aramaic)'
  };
  const PRONOUN_SUB = {
    P: 'Personal', R: 'Relative', D: 'Demonstrative', I: 'Interrogative',
    X: 'Indefinite', F: 'Reflexive', C: 'Reciprocal', S: 'Possessive',
    K: 'Correlative', Q: 'Correlative/Interrogative'
  };
  const TENSE_MAP = { P: 'Present', I: 'Imperfect', F: 'Future', A: 'Aorist', R: 'Perfect', L: 'Pluperfect' };
  const VOICE_MAP = { A: 'Active', M: 'Middle', P: 'Passive', E: 'Middle/Passive', D: 'Middle Deponent', O: 'Passive Deponent', N: 'Mid/Pass Deponent', Q: 'Impersonal Active' };
  const MOOD_MAP = { I: 'Indicative', S: 'Subjunctive', O: 'Optative', M: 'Imperative', N: 'Infinitive', P: 'Participle' };
  const CASE_MAP = { N: 'Nominative', G: 'Genitive', D: 'Dative', A: 'Accusative', V: 'Vocative' };
  const NUM_MAP = { S: 'Singular', P: 'Plural' };
  const GEN_MAP = { M: 'Masculine', F: 'Feminine', N: 'Neuter' };
  const PER_MAP = { '1': '1st Person', '2': '2nd Person', '3': '3rd Person' };

  function decodeRMAC(rmac) {
    const res = {
      raw: rmac || '',
      pos: 'Unknown',
      subType: '',
      tense: '-',
      mood: '-',
      voice: '-',
      caseVal: '-',
      gender: '-',
      number: '-',
      person: '-',
      degree: '',
      isProper: false
    };
    if (!rmac) return res;
    const parts = rmac.split('-');
    const p0 = parts[0];
    res.pos = POS_MAP[p0] || p0;
    if (PRONOUN_SUB[p0]) res.subType = PRONOUN_SUB[p0];

    if (parts.includes('P') || parts.includes('L') || parts.includes('T') || parts.includes('PRI') || parts.includes('LI') || parts.includes('OI')) {
      if (p0 === 'N' && parts.length >= 3 && ['P', 'L', 'T'].includes(parts[2])) res.isProper = true;
      if (p0 === 'N' && ['PRI', 'LI', 'OI'].includes(parts[1])) res.isProper = true;
    }
    if (p0 === 'A' && parts.length >= 3) {
      if (parts[2] === 'C') res.degree = 'Comparative';
      else if (parts[2] === 'S') res.degree = 'Superlative';
    }

    if (['PREP', 'CONJ', 'ADV', 'PRT', 'INJ', 'HEB', 'ARAM'].includes(p0)) {
      if (parts[1] === 'N') res.subType = 'Negative';
      else if (parts[1] === 'I') res.subType = 'Interrogative';
      else if (parts[1] === 'C') res.subType = 'Comparative';
      else if (parts[1] === 'S') res.subType = 'Superlative';
      else if (parts[1] === 'K') res.subType = 'Crasis';
      return res;
    }

    if (p0 === 'V' && parts[1]) {
      let tvm = parts[1];
      if (tvm.startsWith('2')) tvm = tvm.slice(1);
      res.tense = TENSE_MAP[tvm[0]] || '-';
      res.voice = VOICE_MAP[tvm[1]] || '-';
      res.mood = MOOD_MAP[tvm[2]] || '-';
      const tail = parts[2] || '';
      if (res.mood === 'Participle' && tail.length >= 3) {
        res.caseVal = CASE_MAP[tail[0]] || '-';
        res.number = NUM_MAP[tail[1]] || '-';
        res.gender = GEN_MAP[tail[2]] || '-';
      } else if (res.mood !== 'Infinitive' && tail.length >= 2) {
        res.person = PER_MAP[tail[0]] || '-';
        res.number = NUM_MAP[tail[1]] || '-';
      }
      return res;
    }

    const code = parts[1] || '';
    if (code) {
      if (['1', '2', '3'].includes(code[0])) {
        res.person = PER_MAP[code[0]] || '-';
        if (p0 === 'S' && code.length >= 4) {
          res.caseVal = CASE_MAP[code[2]] || '-';
          res.number = NUM_MAP[code[3]] || '-';
          res.gender = GEN_MAP[code[4]] || '-';
        } else {
          res.caseVal = CASE_MAP[code[1]] || '-';
          res.number = NUM_MAP[code[2]] || '-';
          res.gender = GEN_MAP[code[3]] || '-';
        }
      } else {
        if (code === 'OI' || code === 'LI' || code === 'PRI') {
          res.subType = 'Indeclinable Proper Noun';
          res.isProper = true;
        } else {
          res.caseVal = CASE_MAP[code[0]] || '-';
          res.number = NUM_MAP[code[1]] || '-';
          res.gender = GEN_MAP[code[2]] || '-';
        }
      }
    }
    return res;
  }

  // =========================================================================
  // CLAUSE-BOUNDARY & HELPER UTILITIES

export { POS_MAP, TENSE_MAP, VOICE_MAP, MOOD_MAP, CASE_MAP, decodeRMAC };
