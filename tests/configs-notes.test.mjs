import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { AGENT_FIT_RULE, AGENT_MIN_TPM, lowAgentTpm, providerNotes, selectedByDefault } from '../site/src/lib/configs.ts';

const dir = new URL('../site/src/data/providers/', import.meta.url);
const providers = readdirSync(dir)
  .filter(f => f.endsWith('.json') && !f.startsWith('_'))
  .map(f => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));

test('non-commercial providers start unchecked; everything else starts selected', () => {
  assert.equal(selectedByDefault({ tags: ['openai-compatible', 'non-commercial'] }), false);
  assert.equal(selectedByDefault({ tags: ['openai-compatible'] }), true);
  assert.equal(selectedByDefault({ tags: null }), true);
  assert.equal(selectedByDefault({}), true);
});

test('agent-fit flag only uses a published TPM below the threshold', () => {
  assert.equal(AGENT_MIN_TPM, 30_000);
  assert.match(AGENT_FIT_RULE, /30,000 tokens per minute/);
  assert.equal(lowAgentTpm({ tpm: 8000 }), 8000);
  assert.equal(lowAgentTpm({ tpm: AGENT_MIN_TPM }), null);
  assert.equal(lowAgentTpm({ tpm: 1_000_000 }), null);
  // Missing or invalid limits are never treated as low (or as anything).
  for (const tpm of [null, undefined, NaN, 0, -1]) assert.equal(lowAgentTpm({ tpm }), null, String(tpm));
});

test('notes follow the tags and limits, in a fixed order', () => {
  assert.deepEqual(providerNotes({ tags: [] }), []);
  const notes = providerNotes({ tags: ['free-tier-data-used', 'non-commercial'], tpm: 8000 });
  assert.deepEqual(notes.map(n => n.kind), ['non-commercial', 'free-tier-data', 'agent-tpm']);
  assert.equal(notes[2].text, 'Published limit 8,000 TPM — likely too low for coding agents, whose single requests often exceed it');
});

test('catalog snapshot: the flags match the bundled provider data', () => {
  const active = providers.filter(p => p.status === 'active');
  for (const p of active) {
    const nc = Array.isArray(p.tags) && p.tags.includes('non-commercial');
    assert.equal(selectedByDefault(p), !nc, p.id);
    const tpmNote = providerNotes(p).find(n => n.kind === 'agent-tpm');
    assert.equal(Boolean(tpmNote), typeof p.tpm === 'number' && p.tpm > 0 && p.tpm < AGENT_MIN_TPM, p.id);
  }
  // At least one provider is selected by default, so the page never opens empty.
  assert.ok(active.some(selectedByDefault));
});
