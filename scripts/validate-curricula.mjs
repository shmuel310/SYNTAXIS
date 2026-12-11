#!/usr/bin/env node
/**
 * P6: Validate all curriculum JSON files in data/curricula/*.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'data', 'curricula');

const ALLOWED_GRC_FIELDS = new Set(['pos', 'tense', 'voice', 'mood', 'person', 'caseVal', 'number', 'gender']);
const ALLOWED_HBO_FIELDS = new Set(['pos', 'binyan', 'conj', 'person', 'gender', 'number', 'state']);

const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));
if (files.length === 0) {
  console.error('No curriculum files found in data/curricula/');
  process.exit(1);
}

const errors = [];
for (const file of files) {
  const full = path.join(dir, file);
  let data;
  try {
    data = JSON.parse(fs.readFileSync(full, 'utf8'));
  } catch (err) {
    errors.push(`${file}: invalid JSON (${err.message})`);
    continue;
  }
  if (!data.id || !data.title || !['grc', 'hbo'].includes(data.lang)) {
    errors.push(`${file}: missing id, title, or valid lang (grc|hbo)`);
    continue;
  }
  if (!Array.isArray(data.chapters) || data.chapters.length === 0) {
    errors.push(`${file}: chapters must be a non-empty array`);
    continue;
  }
  const allowed = data.lang === 'grc' ? ALLOWED_GRC_FIELDS : ALLOWED_HBO_FIELDS;
  let prevN = -1;
  for (const ch of data.chapters) {
    if (typeof ch.n !== 'number' || ch.n <= prevN) {
      errors.push(`${file}: chapter n=${ch.n} must be strictly increasing number`);
    }
    prevN = ch.n;
    if (!Array.isArray(ch.features) || ch.features.length === 0) {
      errors.push(`${file}: chapter ${ch.n} must have non-empty features array`);
      continue;
    }
    for (const pat of ch.features) {
      for (const k of Object.keys(pat)) {
        if (!allowed.has(k)) {
          errors.push(`${file}: chapter ${ch.n} uses unknown ${data.lang} feature key "${k}"`);
        }
      }
    }
  }
  console.log(`  OK ${file} (${data.lang}, ${data.chapters.length} chapters)`);
}

if (errors.length > 0) {
  console.error('Curriculum validation failed:\n' + errors.map(e => '  - ' + e).join('\n'));
  process.exit(1);
}
console.log(`Validated ${files.length} curriculum files with 0 errors.`);
