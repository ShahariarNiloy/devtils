/** What /api/seo/site and /api/seo/links report. Shared by server and browser. */

export interface Hop {
  url: string;
  status: number;
}

/** One way of typing the site's address (http/https, with or without www). */
export interface VariantResult {
  start: string;
  finalUrl?: string;
  status?: number;
  hops?: Hop[];
  /** Set when it couldn't be fetched (no such host, timeout, refused). */
  error?: string;
}

export interface SitemapFile {
  url: string;
  status?: number;
  kind: "urlset" | "index" | "invalid" | "compressed" | "missing" | "error";
  /** <loc> entries read. */
  count: number;
  /** Over the size cap: only the start was read. */
  truncated?: boolean;
  error?: string;
}

export interface SiteInfo {
  /** The site's home page typed four ways (two for a subdomain). */
  variants: VariantResult[];
  /** Sitemap: lines in robots.txt; null when there's no robots.txt. */
  robotsSitemaps: string[] | null;
  /** Sitemap files read, index first, then the children checked. */
  sitemaps: SitemapFile[];
  /**
   * Whether the page is in the sitemap: "yes", "no", "variant" (listed under
   * another form of the address), or "unknown" (no sitemap, or an index with
   * more files than were read).
   */
  listed: "yes" | "no" | "variant" | "unknown";
  listedAs?: string;
  lastmod?: string;
  /** For a sitemap index: child files read, and how many it lists. */
  checkedChildren?: number;
  totalChildren?: number;
  llms: { url: string; status?: number; found: boolean };
}

export interface LinkResult {
  url: string;
  internal: boolean;
  status?: number;
  finalUrl?: string;
  redirects?: number;
  error?: string;
}

export interface LinksInfo {
  /** Unique http(s) links on the page. */
  found: number;
  results: LinkResult[];
}
