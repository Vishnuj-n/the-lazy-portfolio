import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'vitest';
import { buildRedirects, generateRedirectsFiles } from '../scripts/generate-redirects.js';

test('buildRedirects extracts valid live URLs, falls back to links.live, and skips reserved/invalid entries', () => {
  const redirects = buildRedirects([
    { repoName: 'order_mcp', title: 'Order MCP', liveUrl: 'https://order-mcp.azurecontainerapps.io' },
    { repoName: 'git-show', title: 'Git Show', links: { live: 'https://git-show-seven.vercel.app' } },
    { repoName: 'project', title: 'Reserved', liveUrl: 'https://reserved.example.com' },
    { repoName: 'bad-url', title: 'Bad URL', liveUrl: 'javascript:alert(1)' },
    { repoName: 'no-live', title: 'No Live' },
    { repoName: 'ORDER_MCP', title: 'Duplicate', liveUrl: 'https://duplicate.example.com' },
  ]);

  assert.deepEqual(redirects, [
    { slug: 'git-show', target: 'https://git-show-seven.vercel.app/', title: 'Git Show' },
    { slug: 'order_mcp', target: 'https://order-mcp.azurecontainerapps.io/', title: 'Order MCP' },
  ]);
});

test('generateRedirectsFiles writes root vercel.json and static HTML fallbacks without dist/_redirects or dist/vercel.json', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'portfolio-redirects-'));
  const projectsPath = join(dir, 'projects.json');
  const outDir = join(dir, 'dist');
  const vercelConfigPath = join(dir, 'vercel.json');

  await writeFile(projectsPath, JSON.stringify([
    { repoName: 'order_mcp', title: 'Order MCP', liveUrl: 'https://order-mcp.example.com/api' },
    { repoName: 'studyloop', title: 'StudyLoop', links: { live: 'https://studyloop.example.com' } },
  ]));

  try {
    const generated = await generateRedirectsFiles({ projectsPath, outDir, vercelConfigPath });
    assert.equal(generated.length, 2);

    await assert.rejects(() => access(join(outDir, '_redirects')));
    await assert.rejects(() => access(join(outDir, 'vercel.json')));

    const vercel = JSON.parse(await readFile(vercelConfigPath, 'utf8'));
    assert.equal(vercel.$schema, 'https://openapi.vercel.sh/vercel.json');
    assert.deepEqual(vercel.redirects, [
      { source: '/order_mcp', destination: 'https://order-mcp.example.com/api', statusCode: 302 },
      { source: '/studyloop', destination: 'https://studyloop.example.com/', statusCode: 302 },
    ]);

    const fallbackHtml = await readFile(join(outDir, 'order_mcp', 'index.html'), 'utf8');
    assert.ok(fallbackHtml.includes('http-equiv="refresh"'));
    assert.ok(fallbackHtml.includes('rel="dns-prefetch" href="https://order-mcp.example.com"'));
    assert.ok(fallbackHtml.includes('rel="preconnect" href="https://order-mcp.example.com"'));
    assert.ok(fallbackHtml.includes('window.location.replace("https://order-mcp.example.com/api")'));
    assert.ok(fallbackHtml.includes('#080808'));
    assert.ok(fallbackHtml.includes('#c8f542'));
    assert.ok(fallbackHtml.includes('Open App'));
    assert.ok(fallbackHtml.includes('Back to Portfolio'));
    assert.ok(fallbackHtml.includes('Waking server'));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
