import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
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

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function buildFallbackHtml(slug, target, title) {
  const safeTarget = escapeHtml(target);
  const safeTitle = escapeHtml(title);
  const jsonTarget = JSON.stringify(target);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="refresh" content="0;url=${safeTarget}" />
    <link rel="canonical" href="${safeTarget}" />
    <title>Redirecting to ${safeTitle}...</title>
  </head>
  <body>
    <p>Redirecting /${escapeHtml(slug)} to <a href="${safeTarget}">${safeTarget}</a>...</p>
    <script>window.location.replace(${jsonTarget});</script>
  </body>
</html>
`;
}

export async function generateRedirectsFiles({
  projectsPath = resolve('src/data/projects.json'),
  outDir = resolve('dist'),
} = {}) {
  const raw = await readFile(projectsPath, 'utf8');
  const projects = JSON.parse(raw);
  const redirects = buildRedirects(Array.isArray(projects) ? projects : []);

  await mkdir(outDir, { recursive: true });

  const netlifyLines = redirects.map(({ slug, target }) => `/${slug} ${target} 302`);
  await writeFile(
    join(outDir, '_redirects'),
    netlifyLines.length > 0 ? `${netlifyLines.join('\n')}\n` : '',
    'utf8',
  );

  const vercelConfig = {
    redirects: redirects.map(({ slug, target }) => ({
      source: `/${slug}`,
      destination: target,
      permanent: false,
    })),
  };
  await writeFile(join(outDir, 'vercel.json'), `${JSON.stringify(vercelConfig, null, 2)}\n`, 'utf8');

  for (const { slug, target, title } of redirects) {
    const slugDir = join(outDir, slug);
    await mkdir(slugDir, { recursive: true });
    await writeFile(join(slugDir, 'index.html'), buildFallbackHtml(slug, target, title), 'utf8');
  }

  return redirects;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const redirects = await generateRedirectsFiles();
    console.log(`Generated ${redirects.length} redirect rule${redirects.length === 1 ? '' : 's'} in dist/`);
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
