// Tools page (/configs) rules: which providers start selected and which notes each provider carries.
// Every note comes from a catalog field by a rule printed on the page (AGENT_FIT_RULE, SELECTION_RULE);
// nothing here is a judgement about a provider beyond what its catalog entry says.
// Explicit .ts extensions: this module also runs directly under Node in tests/configs-*.test.mjs.
import { formatCount, limitsOf } from './format.ts';
import { NON_COMMERCIAL_LABEL, isNonCommercial, usesFreeTierData } from './terms.ts';

/**
 * Published tokens-per-minute below this are flagged for coding agents. CLI and IDE coding agents send the
 * system prompt, tool definitions and file context with every request, so a single request can use tens of
 * thousands of tokens.
 */
export const AGENT_MIN_TPM = 30_000;

export const SELECTION_RULE = 'Providers whose free tier is limited to non-commercial or non-production use start unchecked.';
export const AGENT_FIT_RULE = `Flagged when the published limit is below ${formatCount(AGENT_MIN_TPM)} tokens per minute.`;

interface ConfigProvider {
  tags?: readonly string[] | null;
  rpm?: number | null;
  tpm?: number | null;
  quota_note?: string | null;
}

export type ProviderNoteKind = 'non-commercial' | 'free-tier-data' | 'agent-tpm';
export interface ProviderNote { kind: ProviderNoteKind; text: string }

/** Selected on first load: every active provider except those whose free tier is non-commercial only. */
export function selectedByDefault(p: ConfigProvider): boolean {
  return !isNonCommercial(p);
}

/** Published TPM when it is below AGENT_MIN_TPM; null when it is higher or not published (never guessed). */
export function lowAgentTpm(p: ConfigProvider): number | null {
  const { tpm } = limitsOf(p);
  return tpm != null && tpm > 0 && tpm < AGENT_MIN_TPM ? tpm : null;
}

/** Notes shown next to a provider on /configs and written as comments into its config block. */
export function providerNotes(p: ConfigProvider): ProviderNote[] {
  const notes: ProviderNote[] = [];
  if (isNonCommercial(p)) notes.push({ kind: 'non-commercial', text: NON_COMMERCIAL_LABEL });
  if (usesFreeTierData(p)) notes.push({ kind: 'free-tier-data', text: 'Provider may use free-tier data to improve its products' });
  const tpm = lowAgentTpm(p);
  if (tpm != null) {
    notes.push({
      kind: 'agent-tpm',
      text: `Published limit ${formatCount(tpm)} TPM — likely too low for coding agents, whose single requests often exceed it`,
    });
  }
  return notes;
}
