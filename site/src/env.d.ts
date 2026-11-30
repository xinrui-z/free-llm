/// <reference types="astro/client" />
interface ImportMetaEnv {
  // Build-time values injected by astro.config.mjs (vite.define).
  readonly CATALOG_DYNAMIC: boolean;
  readonly CATALOG_API_URL: string;
  readonly CATALOG_CACHE_TTL_MS: string;
  readonly PUBLIC_STATUS_WORKER_URL?: string;
  // Analytics and search engine verification (astro.config.mjs). All optional; unset means off.
  readonly PUBLIC_ANALYTICS_PROVIDER?: '' | 'umami' | 'debug';
  readonly PUBLIC_ANALYTICS_SITE_ID?: string;
  readonly PUBLIC_ANALYTICS_SRC?: string;
  readonly PUBLIC_GOOGLE_SITE_VERIFICATION?: string;
  readonly PUBLIC_BING_SITE_VERIFICATION?: string;
}
// Provided by astro.config.mjs: the CHECKER service binding in a production dynamic build, otherwise undefined.
declare module 'virtual:checker-binding' {
  export function checkerBinding(): Promise<import('./lib/catalog').CatalogBinding | undefined>;
}
declare namespace App {
  interface Locals {
    catalog?: import('./lib/catalog').CatalogState;
  }
}
interface Window {
  showToast?: (message: string, type?: 'success' | 'error' | 'info' | 'warning', duration?: number) => void;
  /** Recorded analytics events when PUBLIC_ANALYTICS_PROVIDER=debug (tests). */
  __analytics?: { name: string; props: Record<string, string | number | boolean> }[];
}
