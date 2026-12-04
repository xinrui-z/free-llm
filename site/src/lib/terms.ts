// Usage terms derived from catalog tags. Tags travel through both the bundled snapshot and the live
// catalog API, so terms are expressed as tags rather than new schema fields.
// Explicit .ts-free module with no imports: it also runs directly under Node in tests.

/**
 * The provider limits its free tier to non-commercial, evaluation, testing or non-production use. Some
 * providers say "non-commercial" (Cohere trial keys, ModelScope), others only "not for production" (NVIDIA
 * NIM), so copy for this tag must name both rather than claim the narrower "non-commercial only".
 */
export const TAG_NON_COMMERCIAL = 'non-commercial';
/** Full label for TAG_NON_COMMERCIAL, used on /configs (note and YAML comment). */
export const NON_COMMERCIAL_LABEL = 'Non-commercial / non-production use only';
/** Same claim, short enough for the one-line /configs provider checkbox at phone width. */
export const NON_COMMERCIAL_SHORT = 'Non-commercial / non-prod';
/** The provider's official docs say free-tier prompts/outputs may be used to improve its products. */
export const TAG_TRAINS_ON_FREE_DATA = 'free-tier-data-used';
/**
 * The API is reachable from mainland China without a proxy: either the provider documents this, or the API is
 * run by a mainland-China operator from a mainland (.cn) endpoint named in its official docs (e.g. BigModel's
 * open.bigmodel.cn, ModelScope's api-inference.modelscope.cn). A provider's own sources must show one of the two.
 */
export const TAG_CHINA_AVAILABLE = 'china-available';

interface Tagged { tags?: readonly string[] | null }

const has = (p: Tagged, tag: string) => Array.isArray(p.tags) && p.tags.includes(tag);

export const isNonCommercial = (p: Tagged) => has(p, TAG_NON_COMMERCIAL);
export const usesFreeTierData = (p: Tagged) => has(p, TAG_TRAINS_ON_FREE_DATA);
export const isChinaAvailable = (p: Tagged) => has(p, TAG_CHINA_AVAILABLE);
