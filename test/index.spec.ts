import { env, exports } from 'cloudflare:workers';
import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';
import worker from '../src';

const WORKER_ORIGIN = 'http://example.com';

function postForm(path: string, body: Record<string, string>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(body)) {
    form.append(key, value);
  }
  return new Request(WORKER_ORIGIN + path, { method: 'POST', body: form });
}

describe('xtools worker', () => {
  describe('GET /', () => {
    it('renders links to Xhome and Xsearch', async () => {
      const request = new Request(WORKER_ORIGIN + '/');
      const ctx = createExecutionContext();
      const response = await worker.fetch(request, env, ctx);
      await waitOnExecutionContext(ctx);
      const html = await response.text();
      expect(html).toContain('Xhome');
      expect(html).toContain('Xsearch');
    });
  });

  describe('GET /xhome', () => {
    it('renders the search form', async () => {
      const request = new Request(WORKER_ORIGIN + '/xhome');
      const ctx = createExecutionContext();
      const response = await worker.fetch(request, env, ctx);
      await waitOnExecutionContext(ctx);
      const html = await response.text();
      expect(html).toContain('type="date"');
      expect(html).toContain('filter');
    });
  });

  describe('POST /xhome', () => {
    it('redirects to x.com search with until and filter', async () => {
      const ctx = createExecutionContext();
      const response = await worker.fetch(postForm('/xhome', { until: '2026-08-12', filter: 'filter:images' }), env, ctx);
      await waitOnExecutionContext(ctx);
      expect(response.status).toBe(302);
      expect(response.headers.get('Location')).toBe(
        'https://x.com/search?q=-filter:replies%20filter:images%20until:2026-08-12&f=live&pf=on',
      );
    });
  });

  describe('GET /xsearch', () => {
    it('renders japaneseOnly unchecked by default', async () => {
      const request = new Request(WORKER_ORIGIN + '/xsearch');
      const ctx = createExecutionContext();
      const response = await worker.fetch(request, env, ctx);
      await waitOnExecutionContext(ctx);
      const html = await response.text();
      expect(html).toContain('name="japaneseOnly"');
      expect(html).not.toMatch(/name="japaneseOnly"[^>]*\schecked/);
    });

    it('always shows recentOnly unchecked by default', async () => {
      const request = new Request(WORKER_ORIGIN + '/xsearch');
      const ctx = createExecutionContext();
      const response = await worker.fetch(request, env, ctx);
      await waitOnExecutionContext(ctx);
      const html = await response.text();
      expect(html).toContain('name="recentOnly"');
      expect(html).not.toMatch(/name="recentOnly"[^>]*\schecked/);
      expect(html).toContain('1週間以内のポストのみ');
    });

    it('offers count operators as direct fragments', async () => {
      const request = new Request(WORKER_ORIGIN + '/xsearch');
      const ctx = createExecutionContext();
      const response = await worker.fetch(request, env, ctx);
      await waitOnExecutionContext(ctx);
      const html = await response.text();
      expect(html).toContain('value="min_faves"');
      expect(html).toContain('value="min_replies"');
      expect(html).toContain('value="-min_faves"');
      expect(html).toContain('value="-min_replies"');
      expect(html).not.toContain('value="max_faves"');
      expect(html).not.toContain('value="max_replies"');
    });

    it('renders display options before search conditions', async () => {
      const request = new Request(WORKER_ORIGIN + '/xsearch');
      const ctx = createExecutionContext();
      const response = await worker.fetch(request, env, ctx);
      await waitOnExecutionContext(ctx);
      const html = await response.text();
      expect(html.indexOf('表示')).toBeLessThan(html.indexOf('検索条件'));
    });

    it('renders latestOnly before followersOnly', async () => {
      const request = new Request(WORKER_ORIGIN + '/xsearch');
      const ctx = createExecutionContext();
      const response = await worker.fetch(request, env, ctx);
      await waitOnExecutionContext(ctx);
      const html = await response.text();
      expect(html.indexOf('name="latestOnly"')).toBeLessThan(html.indexOf('name="followersOnly"'));
    });

    it('renders recentOnly before japaneseOnly before excludeReplies', async () => {
      const request = new Request(WORKER_ORIGIN + '/xsearch');
      const ctx = createExecutionContext();
      const response = await worker.fetch(request, env, ctx);
      await waitOnExecutionContext(ctx);
      const html = await response.text();
      expect(html.indexOf('name="recentOnly"')).toBeLessThan(html.indexOf('name="japaneseOnly"'));
      expect(html.indexOf('name="japaneseOnly"')).toBeLessThan(html.indexOf('name="excludeReplies"'));
    });
  });

  describe('POST /xsearch', () => {
    it('redirects with the assembled query', async () => {
      const ctx = createExecutionContext();
      const response = await worker.fetch(
        postForm('/xsearch', {
          query: '検索語',
          japaneseOnly: 'true',
          excludeReplies: 'true',
          followersOnly: 'true',
          filter: 'filter:links',
          since: '2026-01-01',
          until: '2026-08-12',
          countType: 'min_faves',
          countValue: '100',
        }),
        env,
        ctx,
      );
      await waitOnExecutionContext(ctx);
      expect(response.status).toBe(302);
      expect(response.headers.get('Location')).toBe(
        'https://x.com/search?q=lang%3Aja%20-filter%3Areplies%20filter%3Alinks%20since%3A2026-01-01%20until%3A2026-08-12%20min_faves%3A100%20%E6%A4%9C%E7%B4%A2%E8%AA%9E&pf=on',
      );
    });

    it('omits lang:ja when japaneseOnly is unchecked', async () => {
      const ctx = createExecutionContext();
      const response = await worker.fetch(postForm('/xsearch', { query: 'hello' }), env, ctx);
      await waitOnExecutionContext(ctx);
      expect(response.status).toBe(302);
      expect(response.headers.get('Location')).toBe('https://x.com/search?q=hello');
    });

    it('adds pf=on when followersOnly is checked', async () => {
      const ctx = createExecutionContext();
      const response = await worker.fetch(postForm('/xsearch', { query: 'hello', followersOnly: 'true' }), env, ctx);
      await waitOnExecutionContext(ctx);
      expect(response.status).toBe(302);
      expect(response.headers.get('Location')).toBe('https://x.com/search?q=hello&pf=on');
    });

    it('omits pf when followersOnly is unchecked', async () => {
      const ctx = createExecutionContext();
      const response = await worker.fetch(postForm('/xsearch', { query: 'hello' }), env, ctx);
      await waitOnExecutionContext(ctx);
      expect(response.status).toBe(302);
      expect(response.headers.get('Location')).toBe('https://x.com/search?q=hello');
    });

    it('passes through -min_faves fragment', async () => {
      const ctx = createExecutionContext();
      const response = await worker.fetch(postForm('/xsearch', { query: 'hello', countType: '-min_faves', countValue: '100' }), env, ctx);
      await waitOnExecutionContext(ctx);
      expect(response.status).toBe(302);
      expect(response.headers.get('Location')).toBe('https://x.com/search?q=-min_faves%3A100%20hello');
    });

    it('passes through -min_replies fragment', async () => {
      const ctx = createExecutionContext();
      const response = await worker.fetch(postForm('/xsearch', { query: 'hello', countType: '-min_replies', countValue: '100' }), env, ctx);
      await waitOnExecutionContext(ctx);
      expect(response.status).toBe(302);
      expect(response.headers.get('Location')).toBe('https://x.com/search?q=-min_replies%3A100%20hello');
    });

    it('adds since when recentOnly is checked and no advanced dates', async () => {
      const ctx = createExecutionContext();
      const response = await worker.fetch(postForm('/xsearch', { query: 'hello', recentOnly: 'true' }), env, ctx);
      await waitOnExecutionContext(ctx);
      expect(response.status).toBe(302);
      expect(response.headers.get('Location')).toMatch(/since%3A\d{4}-\d{2}-\d{2}/);
    });

    it('prefers advanced since over recentOnly', async () => {
      const ctx = createExecutionContext();
      const response = await worker.fetch(
        postForm('/xsearch', { query: 'hello', recentOnly: 'true', since: '2026-01-01' }),
        env,
        ctx,
      );
      await waitOnExecutionContext(ctx);
      expect(response.status).toBe(302);
      expect(response.headers.get('Location')).toBe('https://x.com/search?q=since%3A2026-01-01%20hello');
    });

    it('prefers advanced until over recentOnly', async () => {
      const ctx = createExecutionContext();
      const response = await worker.fetch(
        postForm('/xsearch', { query: 'hello', recentOnly: 'true', until: '2026-08-01' }),
        env,
        ctx,
      );
      await waitOnExecutionContext(ctx);
      expect(response.status).toBe(302);
      expect(response.headers.get('Location')).toBe('https://x.com/search?q=until%3A2026-08-01%20hello');
    });
  });

  describe('unknown route', () => {
    it('returns 404', async () => {
      const response = await exports.default.fetch(WORKER_ORIGIN + '/nope');
      expect(response.status).toBe(404);
    });
  });
});
