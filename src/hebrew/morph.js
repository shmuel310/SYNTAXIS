/**
 * Pure Hebrew morphology decoder and constants (P1.1, P1.3).
 */
    const OT_BOOKS = [
      { id: 1,  name: 'Genesis',        zh: '創世記',     heb: 'בְּרֵאשִׁית',   oshb: 'Gen',   mac: '01-Gen', ch: 50 },
      { id: 2,  name: 'Exodus',         zh: '出埃及記',   heb: 'שְׁמוֹת',       oshb: 'Exod',  mac: '02-Exo', ch: 40 },
      { id: 3,  name: 'Leviticus',      zh: '利未記',     heb: 'וַיִּקְרָא',    oshb: 'Lev',   mac: '03-Lev', ch: 27 },
      { id: 4,  name: 'Numbers',        zh: '民數記',     heb: 'בְּמִדְבַּר',   oshb: 'Num',   mac: '04-Num', ch: 36 },
      { id: 5,  name: 'Deuteronomy',    zh: '申命記',     heb: 'דְּבָרִים',     oshb: 'Deut',  mac: '05-Deu', ch: 34 },
      { id: 6,  name: 'Joshua',         zh: '約書亞記',   heb: 'יְהוֹשֻׁעַ',    oshb: 'Josh',  mac: '06-Jos', ch: 24 },
      { id: 7,  name: 'Judges',         zh: '士師記',     heb: 'שׁוֹפְטִים',    oshb: 'Judg',  mac: '07-Jdg', ch: 21 },
      { id: 8,  name: 'Ruth',           zh: '路得記',     heb: 'רוּת',          oshb: 'Ruth',  mac: '08-Rut', ch: 4  },
      { id: 9,  name: '1 Samuel',       zh: '撒母耳記上', heb: 'שְׁמוּאֵל א',   oshb: '1Sam',  mac: '09-1Sa', ch: 31 },
      { id: 10, name: '2 Samuel',       zh: '撒母耳記下', heb: 'שְׁמוּאֵל ב',   oshb: '2Sam',  mac: '10-2Sa', ch: 24 },
      { id: 11, name: '1 Kings',        zh: '列王紀上',   heb: 'מְלָכִים א',    oshb: '1Kgs',  mac: '11-1Ki', ch: 22 },
      { id: 12, name: '2 Kings',        zh: '列王紀下',   heb: 'מְלָכִים ב',    oshb: '2Kgs',  mac: '12-2Ki', ch: 25 },
      { id: 13, name: '1 Chronicles',   zh: '歷代志上',   heb: 'דִּבְרֵי הַיָּמִים א', oshb: '1Chr', mac: '13-1Ch', ch: 29 },
      { id: 14, name: '2 Chronicles',   zh: '歷代志下',   heb: 'דִּבְרֵי הַיָּמִים ב', oshb: '2Chr', mac: '14-2Ch', ch: 36 },
      { id: 15, name: 'Ezra',           zh: '以斯拉記',   heb: 'עֶזְרָא',       oshb: 'Ezra',  mac: '15-Ezr', ch: 10 },
      { id: 16, name: 'Nehemiah',       zh: '尼希米記',   heb: 'נְחֶמְיָה',     oshb: 'Neh',   mac: '16-Neh', ch: 13 },
      { id: 17, name: 'Esther',         zh: '以斯帖記',   heb: 'אֶסְתֵּר',      oshb: 'Esth',  mac: '17-Est', ch: 10 },
      { id: 18, name: 'Job',            zh: '約伯記',     heb: 'אִיּוֹב',       oshb: 'Job',   mac: '18-Job', ch: 42 },
      { id: 19, name: 'Psalms',         zh: '詩篇',       heb: 'תְּהִלִּים',    oshb: 'Ps',    mac: '19-Psa', ch: 150 },
      { id: 20, name: 'Proverbs',       zh: '箴言',       heb: 'מִשְׁלֵי',      oshb: 'Prov',  mac: '20-Pro', ch: 31 },
      { id: 21, name: 'Ecclesiastes',   zh: '傳道書',     heb: 'קֹהֶלֶת',       oshb: 'Eccl',  mac: '21-Ecc', ch: 12 },
      { id: 22, name: 'Song of Songs',  zh: '雅歌',       heb: 'שִׁיר הַשִּׁירִים', oshb: 'Song', mac: '22-Sng', ch: 8 },
      { id: 23, name: 'Isaiah',         zh: '以賽亞書',   heb: 'יְשַׁעְיָהוּ',  oshb: 'Isa',   mac: '23-Isa', ch: 66 },
      { id: 24, name: 'Jeremiah',       zh: '耶利米書',   heb: 'יִרְמְיָהוּ',   oshb: 'Jer',   mac: '24-Jer', ch: 52 },
      { id: 25, name: 'Lamentations',   zh: '耶利米哀歌', heb: 'אֵיכָה',        oshb: 'Lam',   mac: '25-Lam', ch: 5  },
      { id: 26, name: 'Ezekiel',        zh: '以西結書',   heb: 'יְחֶזְקֵאל',    oshb: 'Ezek',  mac: '26-Ezk', ch: 48 },
      { id: 27, name: 'Daniel',         zh: '但以理書',   heb: 'דָּנִיֵּאל',    oshb: 'Dan',   mac: '27-Dan', ch: 12 },
      { id: 28, name: 'Hosea',          zh: '何西阿書',   heb: 'הוֹשֵׁעַ',      oshb: 'Hos',   mac: '28-HOS', ch: 14 },
      { id: 29, name: 'Joel',           zh: '約珥書',     heb: 'יוֹאֵל',        oshb: 'Joel',  mac: '29-Jol', ch: 4  },
      { id: 30, name: 'Amos',           zh: '阿摩司書',   heb: 'עָמוֹס',        oshb: 'Amos',  mac: '30-Amo', ch: 9  },
      { id: 31, name: 'Obadiah',        zh: '俄巴底亞書', heb: 'עֹבַדְיָה',     oshb: 'Obad',  mac: '31-Oba', ch: 1  },
      { id: 32, name: 'Jonah',          zh: '約拿書',     heb: 'יוֹנָה',        oshb: 'Jonah', mac: '32-Jon', ch: 4  },
      { id: 33, name: 'Micah',          zh: '彌迦書',     heb: 'מִיכָה',        oshb: 'Mic',   mac: '33-Mic', ch: 7  },
      { id: 34, name: 'Nahum',          zh: '那鴻書',     heb: 'נַחוּם',        oshb: 'Nah',   mac: '34-Nam', ch: 3  },
      { id: 35, name: 'Habakkuk',       zh: '哈巴谷書',   heb: 'חֲבַקּוּק',     oshb: 'Hab',   mac: '35-Hab', ch: 3  },
      { id: 36, name: 'Zephaniah',      zh: '西番雅書',   heb: 'צְפַנְיָה',     oshb: 'Zeph',  mac: '36-Zep', ch: 3  },
      { id: 37, name: 'Haggai',         zh: '哈該書',     heb: 'חַגַּי',        oshb: 'Hag',   mac: '37-Hag', ch: 2  },
      { id: 38, name: 'Zechariah',      zh: '撒迦利亞書', heb: 'זְכַרְיָה',     oshb: 'Zech',  mac: '38-Zec', ch: 14 },
      { id: 39, name: 'Malachi',        zh: '瑪拉基書',   heb: 'מַלְאָכִי',     oshb: 'Mal',   mac: '39-Mal', ch: 3  }
    ];

export { OT_BOOKS };

    const BINYAN_MAP = {
      q: 'Qal', N: 'Niphal', p: 'Piel', P: 'Pual', h: 'Hiphil', H: 'Hophal', t: 'Hithpael',
      o: 'Polel', O: 'Polal', r: 'Hithpolel', m: 'Poel', M: 'Poal', k: 'Palel', K: 'Pulal',
      Q: 'Qal Passive', l: 'Pilpel', L: 'Polpal', f: 'Hithpalpel', D: 'Nithpael', j: 'Pealal',
      i: 'Pilel', u: 'Hothpaal', c: 'Tiphil', v: 'Hishtaphel', w: 'Nithpalel', y: 'Nithpoel', z: 'Hithpoel'
    };
    const CONJ_MAP = {
      p: 'Perfect (Qatal)', q: 'Sequential Perfect (Weqatal)', i: 'Imperfect (Yiqtol)',
      w: 'Sequential Imperfect (Wayyiqtol)', h: 'Cohortative', j: 'Jussive',
      v: 'Imperative', r: 'Participle Active', s: 'Participle Passive',
      a: 'Infinitive Absolute', c: 'Infinitive Construct'
    };
    const NOUN_TYPE_MAP = { c: 'Common', g: 'Gentilic', p: 'Proper Name' };
    const ADJ_TYPE_MAP  = { a: 'Adjective', c: 'Cardinal Number', g: 'Gentilic', o: 'Ordinal Number' };
    const PRON_TYPE_MAP = { d: 'Demonstrative', f: 'Indefinite', i: 'Interrogative', p: 'Personal', r: 'Relative' };
    const PART_TYPE_MAP = { a: 'Affirmation', d: 'Definite Article', e: 'Exhortation', i: 'Interrogative', j: 'Interjection', m: 'Demonstrative', n: 'Negative', o: 'Direct Object Marker (אֵת)', r: 'Relative' };
    const PERSON_MAP = { '1': '1st', '2': '2nd', '3': '3rd' };
    const GENDER_MAP = { m: 'Masculine', f: 'Feminine', b: 'Both', c: 'Common' };
    const NUMBER_MAP = { s: 'Singular', p: 'Plural', d: 'Dual' };
    const STATE_MAP  = { a: 'Absolute', c: 'Construct', d: 'Determined' };

    const SPLIT_OPTIONS = [
      { id: 'C',  label: 'Conjunction וְ (C)',         zh: '連接詞 וְ (C)' },
      { id: 'R',  label: 'Preposition בְּ/כְּ/לְ/מִן (R)', zh: '介詞 בְּ/כְּ/לְ/מִן (R)' },
      { id: 'Td', label: 'Definite Article הַ (Td)',  zh: '定冠詞 הַ (Td)' },
      { id: 'Ti', label: 'Interrogative הֲ (Ti)',     zh: '疑問前綴 הֲ (Ti)' },
      { id: 'Tr', label: 'Relative שֶׁ־ (Tr)',         zh: '關係前綴 שֶׁ־ (Tr)' },
      { id: 'Sp', label: 'Pronominal Suffix (Sp)',    zh: '人稱代詞後綴 (Sp)' },
      { id: 'Sd', label: 'Directional ה־ (Sd)',       zh: '方向後綴 ה־ (Sd)' },
      { id: 'Sh', label: 'Paragogic ה־ (Sh)',         zh: '強調後綴 ה־ (Sh)' }
    ];

    const POS_OPTIONS = [
      { v: 'V', label: 'Verb (V)', zh: '動詞 (V)' },
      { v: 'N', label: 'Noun (N)', zh: '名詞 (N)' },
      { v: 'A', label: 'Adjective / Numeral (A)', zh: '形容詞 / 數詞 (A)' },
      { v: 'P', label: 'Pronoun (P)', zh: '代名詞 (P)' },
      { v: 'R', label: 'Preposition (R)', zh: '介詞 (R)' },
      { v: 'C', label: 'Conjunction (C)', zh: '連接詞 (C)' },
      { v: 'D', label: 'Adverb (D)', zh: '副詞 (D)' },
      { v: 'T', label: 'Particle (T)', zh: '助詞 / 語氣詞 (T)' }
    ];

    const ROLE_META = {
      v:   { en: 'Verb / Predicator', zh: '謂語動詞', cls: 'bg-orange-100 text-orange-900 border-orange-300' },
      s:   { en: 'Subject',           zh: '主語',     cls: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
      o:   { en: 'Direct Object',     zh: '直接受詞', cls: 'bg-blue-100 text-blue-900 border-blue-300' },
      p:   { en: 'Predicate',         zh: '表語',     cls: 'bg-purple-100 text-purple-900 border-purple-300' },
      pp:  { en: 'Prep. Phrase',      zh: '介詞片語', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
      adv: { en: 'Adverbial',         zh: '副詞成分', cls: 'bg-zinc-200 text-zinc-800 border-zinc-300' }
    };

    function decodeSingleOshbPart(code) {
      if (!code) return { pos: '', summary: '' };
      const c0 = code[0];
      if (c0 === 'V') {
        const binyan = code[1] || '';
        const conj = code[2] || '';
        const out = { pos: 'V', binyan, conj, person: '', gender: '', number: '', state: '' };
        if (conj === 'r' || conj === 's') {
          out.gender = code[3] || '';
          out.number = code[4] || '';
          out.state = code[5] || '';
        } else if (conj === 'v') {
          out.person = '2';
          out.gender = code[3] || '';
          out.number = code[4] || '';
        } else if (conj !== 'a' && conj !== 'c') {
          out.person = code[3] || '';
          out.gender = code[4] || '';
          out.number = code[5] || '';
        }
        const bits = [BINYAN_MAP[binyan] || binyan, CONJ_MAP[conj] || conj];
        const pgn = (out.person || '') + (out.gender || '') + (out.number || '');
        if (pgn) bits.push(pgn);
        if (out.state) bits.push(STATE_MAP[out.state] || out.state);
        out.summary = bits.filter(Boolean).join(' ');
        return out;
      }
      if (c0 === 'N') {
        const out = { pos: 'N', sub: code[1] || '', gender: code[2] || '', number: code[3] || '', state: code[4] || '' };
        const bits = ['Noun', NOUN_TYPE_MAP[out.sub] || ''];
        const gn = (out.gender || '') + (out.number || '');
        if (gn) bits.push(gn);
        if (out.state) bits.push(STATE_MAP[out.state] || out.state);
        out.summary = bits.filter(Boolean).join(' ');
        return out;
      }
      if (c0 === 'A') {
        const out = { pos: 'A', sub: code[1] || '', gender: code[2] || '', number: code[3] || '', state: code[4] || '' };
        const bits = [ADJ_TYPE_MAP[out.sub] || 'Adjective'];
        const gn = (out.gender || '') + (out.number || '');
        if (gn) bits.push(gn);
        if (out.state) bits.push(STATE_MAP[out.state] || out.state);
        out.summary = bits.filter(Boolean).join(' ');
        return out;
      }
      if (c0 === 'P') {
        const out = { pos: 'P', sub: code[1] || '', person: code[2] || '', gender: code[3] || '', number: code[4] || '' };
        const pgn = (out.person && out.person !== 'x' ? out.person : '') + (out.gender && out.gender !== 'x' ? out.gender : '') + (out.number && out.number !== 'x' ? out.number : '');
        out.summary = [PRON_TYPE_MAP[out.sub] || 'Pronoun', pgn].filter(Boolean).join(' ');
        return out;
      }
      if (c0 === 'R') {
        const hasArt = code === 'Rd';
        return { pos: 'R', sub: hasArt ? 'Rd' : 'R', summary: hasArt ? 'Preposition + Definite Article' : 'Preposition' };
      }
      if (c0 === 'C') return { pos: 'C', summary: 'Conjunction' };
      if (c0 === 'D') return { pos: 'D', summary: 'Adverb' };
      if (c0 === 'T') {
        const sub = code[1] || '';
        return { pos: 'T', sub, summary: PART_TYPE_MAP[sub] || 'Particle' };
      }
      if (c0 === 'S') {
        const sub = code[1] || '';
        if (sub === 'p') {
          const pgn = (code[2] || '') + (code[3] || '') + (code[4] || '');
          return { pos: 'S', sub: 'Sp', person: code[2] || '', gender: code[3] || '', number: code[4] || '', summary: 'Pronominal Suffix ' + pgn };
        }
        if (sub === 'd') return { pos: 'S', sub: 'Sd', summary: 'Directional He' };
        if (sub === 'h') return { pos: 'S', sub: 'Sh', summary: 'Paragogic He' };
        if (sub === 'n') return { pos: 'S', sub: 'Sn', summary: 'Paragogic Nun' };
        return { pos: 'S', sub, summary: 'Suffix' };
      }
      return { pos: c0, summary: code };
    }

    function decodeOshbMorph(fullCode) {
      const raw = (fullCode || '').trim();
      const lang = raw.startsWith('A') ? 'A' : 'H';
      const body = (raw.startsWith('H') || raw.startsWith('A')) ? raw.slice(1) : raw;
      const parts = body.split('/').filter(Boolean);
      const decodedParts = parts.map(decodeSingleOshbPart);

      // Identify prefixes/suffixes for Word Splitting grading
      const splits = new Set();
      let coreIdx = -1;
      for (let i = 0; i < decodedParts.length; i++) {
        const p = decodedParts[i];
        const rawPart = parts[i];
        if (p.pos === 'S') {
          if (rawPart.startsWith('Sp')) splits.add('Sp');
          else if (rawPart === 'Sd') splits.add('Sd');
          else if (rawPart === 'Sh') splits.add('Sh');
          continue;
        }
        if (coreIdx === -1 && ['V', 'N', 'A', 'P', 'D'].includes(p.pos)) {
          coreIdx = i;
        }
      }
      if (coreIdx === -1) {
        // Standalone preposition, conjunction, or particle (last non-suffix part)
        for (let i = decodedParts.length - 1; i >= 0; i--) {
          if (decodedParts[i].pos !== 'S') { coreIdx = i; break; }
        }
      }
      if (coreIdx === -1) coreIdx = 0;

      // Any part BEFORE coreIdx is a prefix!
      for (let i = 0; i < coreIdx; i++) {
        const rawPart = parts[i];
        if (rawPart === 'C') splits.add('C');
        else if (rawPart === 'R') splits.add('R');
        else if (rawPart === 'Rd') { splits.add('R'); splits.add('Td'); }
        else if (rawPart === 'Td') splits.add('Td');
        else if (rawPart === 'Ti') splits.add('Ti');
        else if (rawPart === 'Tr') splits.add('Tr');
      }
      // Also if core itself is Rd (preposition + article)
      if (parts[coreIdx] === 'Rd') {
        splits.add('Td');
      }

      const core = decodedParts[coreIdx] || { pos: '', summary: raw };
      const fullSummary = decodedParts.map(d => d.summary).join(' + ');
      return { lang, raw, parts, decodedParts, coreIdx, core, splits: Array.from(splits), fullSummary };
    }

    function stripHebrewMarks(str, showVowels, showAccents) {
      if (!str) return '';
      let out = str;
      if (!showAccents) {
        out = out.replace(/[\u0591-\u05AF]/g, '');
      }
      if (!showVowels) {
        out = out.replace(/[\u05B0-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]/g, '');
      }
      return out;
    }

    function cleanTranslit(tr) {
      return (tr || '').replace(/^\*+/, '').replace(/@/g, '');
    }
    function cleanZh(zh) {
      return (zh || '').replace(/^@/, '');
    }



const HEBREW_DISCOURSE_BADGES = {
  'כי':   { badge: 'GROUND',    tone: 'amber' },
  'למען': { badge: 'PURPOSE',   tone: 'blue' },
  'לכן':  { badge: 'RESULT',    tone: 'emerald' },
  'אך':   { badge: 'CONTRAST',  tone: 'rose' },
  'רק':   { badge: 'CONTRAST',  tone: 'rose' },
  'אולם': { badge: 'CONTRAST',  tone: 'rose' },
  'אבל':  { badge: 'CONTRAST',  tone: 'rose' },
  'אם':   { badge: 'CONDITION', tone: 'purple' },
  'הנה':  { badge: 'ATTENTION', tone: 'indigo' },
  'אשר':  { badge: 'RELATIVE',  tone: 'zinc' }
};

function stripToConsonants(str) {
  return String(str || '').replace(/[\u0591-\u05C7\u05BE\s]/g, '');
}

/**
 * Pure salience classification pass for Biblical Hebrew tokens (Phase 2.2).
 * High-signal: narrative foreground (wayyiqtol), background/offline shifts (qatal, participles,
 * nominal/verbless clauses), volitionals, infinitive absolutes, casus pendens / fronted constituents,
 * and discourse particles.
 * Returns a map keyed by 0-based token index.
 */
export function classifyHebrewSalience(tokens = [], clauses = []) {
  const result = {};
  if (!Array.isArray(tokens) || tokens.length === 0) return result;

  const decoded = tokens.map(t => decodeOshbMorph(t.m || ''));

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const dec = decoded[i];
    const core = dec.core || {};
    const cons = stripToConsonants(tok.hl || tok.l || tok.w || '');
    const reasons = [];
    let badge = null;
    let badgeTone = null;

    // 1. Discourse particles/conjunctions
    if (HEBREW_DISCOURSE_BADGES[cons]) {
      reasons.push('discourse_marker');
      badge = HEBREW_DISCOURSE_BADGES[cons].badge;
      badgeTone = HEBREW_DISCOURSE_BADGES[cons].tone;
    }

    // 2. Verbal foreground vs offline/background vs volitional vs infinitive absolute
    if (core.pos === 'V') {
      if (core.conj === 'w') {
        reasons.push('wayyiqtol_foreground');
        badge = 'FOREGROUND';
        badgeTone = 'accent';
      } else if (core.conj === 'p') {
        reasons.push('qatal_offline');
        badge = 'OFFLINE';
        badgeTone = 'indigo';
      } else if (core.conj === 'r' || core.conj === 's') {
        reasons.push('participle_offline');
        badge = 'OFFLINE';
        badgeTone = 'teal';
      } else if (core.conj === 'a') {
        reasons.push('infinitive_absolute');
        badge = 'EMPHASIS';
        badgeTone = 'orange';
      } else if (core.conj === 'v' || core.conj === 'j' || core.conj === 'h') {
        reasons.push('volitional');
        badge = 'COMMAND';
        badgeTone = 'rose';
      } else if (core.conj === 'q' || core.conj === 'i') {
        reasons.push('finite_verb');
      }
    }

    result[i] = {
      level: reasons.length > 0 ? 'high' : 'low',
      reasons,
      badge,
      badgeTone
    };
  }

  // 3. Clause-level passes: nominal/verbless clauses & casus pendens / fronted constituents
  const clauseGroups = Array.isArray(clauses) && clauses.length > 0
    ? clauses.map(cl => ({
        rule: String(cl.rule || ''),
        idxs: (cl.w || []).map(seq => seq - 1).filter(i => i >= 0 && i < tokens.length)
      }))
    : [{ rule: '', idxs: tokens.map((_, i) => i) }];

  for (const grp of clauseGroups) {
    const { rule, idxs } = grp;
    if (idxs.length === 0) continue;

    const firstVerbPos = idxs.findIndex(i => {
      const c = decoded[i]?.core;
      return c?.pos === 'V' && !['a', 'c'].includes(c.conj);
    });

    // Verbless / Nominal clause -> mark predicate/subject as OFFLINE/NOMINAL
    if (firstVerbPos === -1) {
      for (const i of idxs) {
        const rl = tokens[i]?.rl || '';
        if (rl === 'p' || rl === 's') {
          result[i].level = 'high';
          if (!result[i].reasons.includes('nominal_clause')) result[i].reasons.push('nominal_clause');
          if (rl === 'p' && !result[i].badge) {
            result[i].badge = 'NOMINAL';
            result[i].badgeTone = 'purple';
          }
        }
      }
      continue;
    }

    // Casus pendens or fronted constituent before verb (disjunctive waw + non-verb, or S/O/PP before V)
    const isPendensRule = /pendens/i.test(rule);
    if (isPendensRule || firstVerbPos > 0) {
      for (let k = 0; k < firstVerbPos; k++) {
        const i = idxs[k];
        const rl = tokens[i]?.rl || '';
        const dec = decoded[i];
        const isNominalFront = ['s', 'o', 'p', 'pp'].includes(rl) || (dec.splits?.includes('C') && ['N', 'P'].includes(dec.core?.pos));
        if (isPendensRule || isNominalFront) {
          result[i].level = 'high';
          if (!result[i].reasons.includes('casus_pendens_fronted')) result[i].reasons.push('casus_pendens_fronted');
          if (!result[i].badge) {
            result[i].badge = isPendensRule ? 'CASUS PENDENS' : 'FRONTED';
            result[i].badgeTone = 'orange';
          }
        }
      }
    }
  }

  return result;
}

export {
  BINYAN_MAP, CONJ_MAP, NOUN_TYPE_MAP, ADJ_TYPE_MAP, PRON_TYPE_MAP, PART_TYPE_MAP,
  PERSON_MAP, GENDER_MAP, NUMBER_MAP, STATE_MAP, SPLIT_OPTIONS, POS_OPTIONS, ROLE_META,
  decodeSingleOshbPart, decodeOshbMorph, stripHebrewMarks, cleanTranslit, cleanZh
};
