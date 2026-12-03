export function escapeDataString(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

const RECENT_WINDOW_DAYS = 30;

function formatRecentSince(base: Date): string {
  return new Date(base.getTime() - RECENT_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export interface XhomeOptions {
  filter?: string;
  until?: string;
}

export function buildXhomeUrl(options: XhomeOptions): string {
  let url = 'https://x.com/search?q=-filter:replies';
  if (options.filter) url += '%20' + options.filter;
  if (options.until) url += '%20until:' + options.until;
  url += '&f=live&pf=on';
  return url;
}

export interface XsearchOptions {
  japaneseOnly?: boolean;
  excludeReplies?: boolean;
  followersOnly?: boolean;
  latestOnly?: boolean;
  filter?: string;
  since?: string;
  until?: string;
  recentOnly?: boolean;
  now?: Date;
  countType?: string;
  countValue?: string;
  query?: string;
  exactMatch?: boolean;
}

export function buildXsearchUrl(options: XsearchOptions): string {
  const parts: string[] = [];

  if (options.japaneseOnly) parts.push('lang:ja');
  if (options.excludeReplies) parts.push('-filter:replies');
  if (options.filter) parts.push(options.filter);
  if (options.since) parts.push('since:' + options.since);
  else if (!options.until && options.recentOnly) {
    const base = options.now ?? new Date();
    parts.push('since:' + formatRecentSince(base));
  }
  if (options.until) parts.push('until:' + options.until);
  if (options.countType && options.countValue) parts.push(options.countType + ':' + options.countValue);
  if (options.query && options.query.trim()) {
    let q = options.query.trim();
    if (options.exactMatch) q = q.split(/\s+/).map((word) => `"${word}"`).join(' ');
    parts.push(q);
  }

  const q = parts.join(' ');
  const encoded = q ? escapeDataString(q) : '';
  let url = 'https://x.com/search?q=' + encoded;
  if (options.latestOnly) url += '&f=live';
  if (options.followersOnly) url += '&pf=on';
  return url;
}
