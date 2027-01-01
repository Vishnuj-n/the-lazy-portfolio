import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const RESERVED_SLUGS = new Set(['project', 'assets', 'api', 'index.html']);

function normalizeHttpUrl(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function buildRedirects(projects = []) {
  const seen = new Set();
  const redirects = [];

  for (const project of projects) {
    if (!project || typeof project !== 'object') continue;
    const rawSlug = typeof project.repoName === 'string' ? project.repoName.trim().toLowerCase() : '';
    if (!rawSlug || RESERVED_SLUGS.has(rawSlug) || seen.has(rawSlug)) continue;
    if (!/^[a-z0-9._-]+$/.test(rawSlug)) continue;

    const target = normalizeHttpUrl(project.liveUrl) || normalizeHttpUrl(project.links?.live);
    if (!target) continue;

    seen.add(rawSlug);
    redirects.push({ slug: rawSlug, target, title: project.title || rawSlug });
  }

  return redirects.sort((a, b) => a.slug.localeCompare(b.slug, 'en'));
}

export async function generateRedirectsFiles({
  projectsPath = resolve('src/data/projects.json'),
  vercelConfigPath = resolve('vercel.json'),
} = {}) {
  const raw = await readFile(projectsPath, 'utf8');
  const projects = JSON.parse(raw);
  const redirects = buildRedirects(Array.isArray(projects) ? projects : []);

  const vercelConfig = {
    $schema: 'https://openapi.vercel.sh/vercel.json',
    redirects: redirects.map(({ slug, target }) => ({
      source: `/${slug}`,
      destination: target,
      statusCode: 302,
    })),
  };
  await writeFile(vercelConfigPath, `${JSON.stringify(vercelConfig, null, 2)}\n`, 'utf8');

  return redirects;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const redirects = await generateRedirectsFiles();
    console.log(`Generated ${redirects.length} redirect rule${redirects.length === 1 ? '' : 's'} in vercel.json`);
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
