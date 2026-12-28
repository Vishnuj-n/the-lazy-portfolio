import assert from 'node:assert/strict';
import { test } from 'vitest';
import {
  collectLiveTargets,
  formatSummaryMarkdown,
  pingTarget,
} from '../scripts/check-live-links.js';

test('collectLiveTargets extracts unique valid http/https live URLs', () => {
  const targets = collectLiveTargets([
    { repoName: 'orderproof-mcp', title: 'Twiggy Genie', liveUrl: 'https://orderproof-mcp.example.com' },
    { repoName: 'git-show', title: 'Git Show', links: { live: 'https://git-show-seven.vercel.app' } },
    { repoName: 'dup', title: 'Duplicate', liveUrl: 'https://orderproof-mcp.example.com/' },
    { repoName: 'bad', title: 'Invalid', liveUrl: 'javascript:alert(1)' },
    { repoName: 'none', title: 'No Live' },
  ]);

  assert.deepEqual(targets, [
    { slug: 'orderproof-mcp', title: 'Twiggy Genie', url: 'https://orderproof-mcp.example.com/' },
    { slug: 'git-show', title: 'Git Show', url: 'https://git-show-seven.vercel.app/' },
  ]);
});

test('pingTarget retries transient 5xx responses and succeeds when healthy', async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    if (calls === 1) return { status: 503 };
    return { status: 200 };
  };

  const result = await pingTarget(
    { slug: 'orderproof-mcp', title: 'Twiggy Genie', url: 'https://orderproof-mcp.example.com/' },
    { fetchImpl, timeoutMs: 5000, retries: 1 },
  );

  assert.equal(calls, 2);
  assert.equal(result.status, 'up');
  assert.equal(result.statusCode, 200);
  assert.equal(result.attempt, 2);
});

test('pingTarget marks non-retryable 404 responses as down without retrying', async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    return { status: 404 };
  };

  const result = await pingTarget(
    { slug: 'missing', title: 'Missing', url: 'https://missing.example.com/' },
    { fetchImpl, timeoutMs: 5000, retries: 2 },
  );

  assert.equal(calls, 1);
  assert.equal(result.status, 'down');
  assert.equal(result.statusCode, 404);
});

test('formatSummaryMarkdown renders health table and counts', () => {
  const md = formatSummaryMarkdown([
    { slug: 'orderproof-mcp', title: 'Twiggy Genie', url: 'https://a.example.com/', status: 'up', statusCode: 200, latencyMs: 120 },
    { slug: 'git-show', title: 'Git Show', url: 'https://b.example.com/', status: 'down', statusCode: null, latencyMs: 500, error: 'Timeout' },
  ]);

  assert.ok(md.includes('### Live Deployment Health Check'));
  assert.ok(md.includes('[Twiggy Genie](https://a.example.com/)'));
  assert.ok(md.includes('UP'));
  assert.ok(md.includes('DOWN (Timeout)'));
  assert.ok(md.includes('1/2 live deployments reachable.'));
});
