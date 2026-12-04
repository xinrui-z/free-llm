import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leadSentences, sentences } from '../site/src/lib/format.ts';

test('sentences split only before a capital, quote or parenthesis, never at abbreviations or decimals', () => {
  assert.deepEqual(sentences(''), []);
  assert.deepEqual(sentences(null), []);
  assert.deepEqual(sentences('Terms (v. 2025-09-19, section 1.4) apply. Gemini 3.8 is free, e.g. for tests. "Quoted" next!'), [
    'Terms (v. 2025-09-19, section 1.4) apply.',
    'Gemini 3.8 is free, e.g. for tests.',
    '"Quoted" next!',
  ]);
  assert.equal(leadSentences('One. Two. Three. Four.'), 'One. Two. Three.');
});

test('the NVIDIA NIM quota note keeps its Trial Terms citation in one sentence', () => {
  const nim = JSON.parse(readFileSync(new URL('../site/src/data/providers/nvidia-nim.json', import.meta.url), 'utf8'));
  const hit = sentences(nim.quota_note).find(s => /improve|train/i.test(s));
  if (hit && /v\. \d/.test(nim.quota_note)) assert.match(hit, /^NVIDIA's API Trial Terms of Service \(v\. /);
});
