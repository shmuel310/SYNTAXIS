/**
 * Shared HTML escaping and UI formatting helpers.
 */

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function csvEscape(v) {
  const s = String(v ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function normalizeGreekForm(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;··:!?()\[\]«»"'\u2018\u2019\u201c\u201d—–-]/g, '')
    .toLowerCase()
    .replace(/ς/g, 'σ')
    .trim();
}

/**
 * Sequence alignment (Longest Common Subsequence) between two token arrays
 * using a key extractor function. Returns an array of length a.length where
 * result[i] is the matched index in b, or -1 if unaligned.
 */
export function alignSequencesLCS(a, b, keyA, keyB) {
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    const ka = keyA(a[i]);
    for (let j = m - 1; j >= 0; j--) {
      if (ka && ka === keyB(b[j])) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }
  const mapping = new Array(n).fill(-1);
  let i = 0, j = 0;
  while (i < n && j < m) {
    const ka = keyA(a[i]);
    if (ka && ka === keyB(b[j])) {
      mapping[i] = j;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }
  return mapping;
}
