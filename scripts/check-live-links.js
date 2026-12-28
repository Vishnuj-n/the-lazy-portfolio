import { appendFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { normalizeLiveUrl } from './fetch-projects.js';

const DEFAULT_PROJECTS_PATH = resolve('src/data/projects.json');
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_RETRIES = 1;

export function collectLiveTargets(projects = []) {
  const seen = new Set();
  const targets = [];

  for (const project of projects) {
    if (!project || typeof project !== 'object') continue;
    const url = normalizeLiveUrl(project.liveUrl) || normalizeLiveUrl(project.links?.live);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    targets.push({
      slug: (project.repoName || project.title || '').toLowerCase(),
      title: project.title || project.repoName || url,
      url,
    });
  }

  return targets;
}

export async function pingTarget(target, {
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  retries = DEFAULT_RETRIES,
} = {}) {
  let lastResult = null;
  const maxAttempts = Math.max(1, 1 + retries);

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const start = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl(target.url, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'zero-maintenance-portfolio-health-check/1.0',
        },
      });
      const latencyMs = Date.now() - start;
      const ok = response.status >= 200 && response.status < 400;
      lastResult = {
        ...target,
        status: ok ? 'up' : 'down',
        statusCode: response.status,
        latencyMs,
        attempt,
        checkedAt: new Date().toISOString(),
      };
      if (ok || (response.status < 500 && response.status !== 429)) {
        return lastResult;
      }
    } catch (error) {
      const latencyMs = Date.now() - start;
      lastResult = {
        ...target,
        status: 'down',
        statusCode: null,
        latencyMs,
        error: error?.name === 'AbortError' ? `Timeout after ${timeoutMs}ms` : (error?.message || String(error)),
        attempt,
        checkedAt: new Date().toISOString(),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return lastResult;
}

export function formatSummaryMarkdown(results = []) {
  const lines = [
    '### Live Deployment Health Check',
    '',
    '| Project | Short Path | Status | HTTP | Latency |',
    '| --- | --- | --- | --- | --- |',
  ];

  for (const r of results) {
    const statusLabel = r.status === 'up' ? 'UP' : `DOWN (${r.error || 'error'})`;
    const httpLabel = r.statusCode ?? '-';
    const shortPath = r.slug ? `/${r.slug}` : '-';
    lines.push(`| [${r.title}](${r.url}) | \`${shortPath}\` | ${statusLabel} | ${httpLabel} | ${r.latencyMs}ms |`);
  }

  const upCount = results.filter((r) => r.status === 'up').length;
  lines.push('', `**Result:** ${upCount}/${results.length} live deployments reachable.`);
  return `${lines.join('\n')}\n`;
}

export async function checkLiveLinks({
  projectsPath = DEFAULT_PROJECTS_PATH,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  retries = DEFAULT_RETRIES,
  logger = console,
} = {}) {
  const raw = await readFile(projectsPath, 'utf8');
  const projects = JSON.parse(raw);
  const targets = collectLiveTargets(Array.isArray(projects) ? projects : []);
  const results = [];

  for (const target of targets) {
    const result = await pingTarget(target, { fetchImpl, timeoutMs, retries });
    results.push(result);
    const label = result.status === 'up' ? 'UP' : 'DOWN';
    const detail = result.statusCode !== null ? `HTTP ${result.statusCode}` : result.error;
    logger.log(`[${label}] ${result.title} (${result.url}) — ${detail} in ${result.latencyMs}ms`);
  }

  return results;
}

export async function main() {
  const results = await checkLiveLinks();
  const summary = formatSummaryMarkdown(results);

  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(process.env.GITHUB_STEP_SUMMARY, summary, 'utf8');
  }

  const failed = results.filter((r) => r.status !== 'up');
  if (failed.length > 0) {
    console.error(`${failed.length} live deployment(s) failed health check.`);
    process.exitCode = 1;
  } else {
    console.log(`All ${results.length} live deployment(s) are healthy.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    await main();
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
