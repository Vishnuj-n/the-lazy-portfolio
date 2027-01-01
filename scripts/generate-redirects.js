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
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getHostname(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function buildFallbackHtml(slug, target, title) {
  const safeTarget = escapeHtml(target);
  const safeTitle = escapeHtml(title);
  const safeSlug = escapeHtml(slug);
  const safeHost = escapeHtml(getHostname(target));
  const jsonTarget = JSON.stringify(target).replaceAll('<', '\\u003c');
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="dark" />
    <meta name="theme-color" content="#080808" />
    <meta http-equiv="refresh" content="0;url=${safeTarget}" />
    <link rel="canonical" href="${safeTarget}" />
    <title>Redirecting to ${safeTitle}...</title>
    <style>
      *, *::before, *::after { box-sizing: border-box; }
      html, body {
        margin: 0;
        padding: 0;
        min-height: 100%;
        background: #080808;
        color: #f0ede8;
        font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        -webkit-font-smoothing: antialiased;
      }
      body {
        display: grid;
        place-items: center;
        min-height: 100svh;
        padding: 24px;
      }
      .card {
        width: 100%;
        max-width: 440px;
        padding: 28px 28px 24px;
        background: #0f0f0f;
        border: 1px solid rgba(240, 237, 232, 0.1);
        border-radius: 14px;
      }
      .status {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 14px;
        font-size: 12px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: rgba(240, 237, 232, 0.62);
      }
      .dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: #c8f542;
        box-shadow: 0 0 12px rgba(200, 245, 66, 0.65);
        animation: pulse 1.2s ease-in-out infinite;
      }
      .title {
        margin: 0 0 12px;
        font-size: 20px;
        font-weight: 600;
        letter-spacing: -0.02em;
        color: #f0ede8;
      }
      .route {
        margin: 0 0 18px;
        padding: 10px 12px;
        border-radius: 8px;
        background: #080808;
        border: 1px solid rgba(240, 237, 232, 0.08);
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
        font-size: 13px;
        line-height: 1.45;
        color: #f0ede8;
        overflow-wrap: anywhere;
      }
      .arrow {
        color: #c8f542;
        padding: 0 4px;
      }
      .track {
        height: 2px;
        width: 100%;
        overflow: hidden;
        border-radius: 999px;
        background: rgba(240, 237, 232, 0.1);
        margin-bottom: 16px;
      }
      .bar {
        height: 100%;
        width: 45%;
        border-radius: 999px;
        background: #c8f542;
        animation: slide 1.1s ease-in-out infinite;
      }
      .fallback {
        margin: 0;
        font-size: 13px;
        color: rgba(240, 237, 232, 0.58);
      }
      .fallback a {
        color: #c8f542;
        text-decoration: none;
        border-bottom: 1px solid rgba(200, 245, 66, 0.35);
        padding-bottom: 1px;
      }
      .fallback a:hover,
      .fallback a:focus-visible {
        border-bottom-color: #c8f542;
      }
      @keyframes pulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.45; transform: scale(0.8); }
      }
      @keyframes slide {
        0% { transform: translateX(-100%); }
        100% { transform: translateX(240%); }
      }
      @media (prefers-reduced-motion: reduce) {
        .dot, .bar { animation: none; }
        .bar { width: 100%; }
      }
    </style>
  </head>
  <body>
    <main class="card" role="status" aria-live="polite">
      <div class="status"><span class="dot" aria-hidden="true"></span><span>Redirecting</span></div>
      <h1 class="title">${safeTitle}</h1>
      <p class="route">/${safeSlug}<span class="arrow" aria-hidden="true">&rarr;</span>${safeHost}</p>
      <div class="track" aria-hidden="true"><div class="bar"></div></div>
      <p class="fallback">Not redirected automatically? <a href="${safeTarget}">Continue to ${safeHost}</a></p>
    </main>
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
