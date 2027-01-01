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

function getOrigin(url) {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

function getHostname(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function getProviderLabel(hostname) {
  const host = String(hostname).toLowerCase();
  if (host.endsWith('.azurecontainerapps.io')) return 'Azure Container Apps';
  if (host.endsWith('.vercel.app')) return 'Vercel';
  if (host.endsWith('.netlify.app')) return 'Netlify';
  if (host.endsWith('.onrender.com')) return 'Render';
  if (host.endsWith('.up.railway.app')) return 'Railway';
  if (host.endsWith('.fly.dev')) return 'Fly.io';
  if (host.endsWith('.github.io')) return 'GitHub Pages';
  return hostname;
}

function formatCompactHost(hostname) {
  const host = String(hostname);
  if (host.length <= 36) return host;
  const parts = host.split('.');
  if (parts.length >= 3) {
    const first = parts[0];
    const domain = parts.slice(-2).join('.');
    const candidate = `${first}\u2026${domain}`;
    if (candidate.length <= 38) return candidate;
  }
  return `${host.slice(0, 16)}\u2026${host.slice(-17)}`;
}

function buildFallbackHtml(slug, target, title) {
  const safeTarget = escapeHtml(target);
  const safeTitle = escapeHtml(title);
  const safeSlug = escapeHtml(slug);
  const hostname = getHostname(target);
  const origin = getOrigin(target);
  const safeOrigin = escapeHtml(origin);
  const safeCompactHost = escapeHtml(formatCompactHost(hostname));
  const safeProvider = escapeHtml(getProviderLabel(hostname));
  const jsonTarget = JSON.stringify(target).replaceAll('<', '\\u003c');
  const preconnectTags = origin
    ? `\n    <link rel="dns-prefetch" href="${safeOrigin}" />\n    <link rel="preconnect" href="${safeOrigin}" crossorigin />`
    : '';
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="dark" />
    <meta name="theme-color" content="#080808" />${preconnectTags}
    <meta http-equiv="refresh" content="0;url=${safeTarget}" />
    <link rel="canonical" href="${safeTarget}" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=Fraunces:opsz,wght@9..144,600&family=JetBrains+Mono:wght@400;500&display=swap" />
    <title>Redirecting to ${safeTitle}...</title>
    <script>window.location.replace(${jsonTarget});</script>
    <style>
      *, *::before, *::after { box-sizing: border-box; }
      :root {
        --bg: #080808;
        --card: #111111;
        --fg: #f0ede8;
        --muted: #9a9690;
        --faint: #6b6760;
        --accent: #c8f542;
        --border: rgba(240, 237, 232, 0.09);
        --radius: 4px;
      }
      html, body {
        margin: 0;
        padding: 0;
        min-height: 100%;
        background-color: var(--bg);
        color: var(--fg);
        font-family: "DM Sans", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
      }
      body {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 100svh;
        padding: 24px;
        background-image:
          radial-gradient(ellipse 520px 320px at 50% 50%, rgba(200, 245, 66, 0.07), transparent 72%),
          linear-gradient(to right, rgba(240, 237, 232, 0.03) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(240, 237, 232, 0.03) 1px, transparent 1px);
        background-size: 100% 100%, 48px 48px, 48px 48px;
        background-position: center center;
      }
      .shell {
        width: 100%;
        max-width: 480px;
      }
      .card {
        position: relative;
        width: 100%;
        background: var(--card);
        border: 1px solid var(--border);
        border-radius: var(--radius);
        box-shadow:
          0 24px 64px rgba(0, 0, 0, 0.55),
          0 0 80px rgba(200, 245, 66, 0.04);
        overflow: hidden;
      }
      .card-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 18px 32px;
        border-bottom: 1px solid rgba(240, 237, 232, 0.07);
      }
      .brand {
        font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 12.5px;
        letter-spacing: -0.01em;
        color: var(--muted);
      }
      .status {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 11px;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: var(--muted);
      }
      .dot {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        background: var(--accent);
        box-shadow: 0 0 10px rgba(200, 245, 66, 0.7);
        animation: pulse 1.3s ease-in-out infinite;
      }
      .card-body {
        padding: 28px 32px 30px;
      }
      .title {
        margin: 0 0 8px;
        font-family: "Fraunces", Georgia, serif;
        font-size: clamp(28px, 6vw, 34px);
        font-weight: 600;
        line-height: 1.1;
        letter-spacing: -0.025em;
        color: var(--fg);
      }
      .subtitle {
        margin: 0 0 24px;
        font-size: 14px;
        line-height: 1.4;
        color: var(--muted);
      }
      .route {
        display: flex;
        align-items: center;
        gap: 10px;
        margin: 0 0 18px;
        padding: 12px 14px;
        border-radius: var(--radius);
        background: var(--bg);
        border: 1px solid rgba(240, 237, 232, 0.08);
        font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 12.5px;
        line-height: 1;
        white-space: nowrap;
        overflow: hidden;
      }
      .slug {
        flex: 0 0 auto;
        color: var(--fg);
      }
      .arrow {
        flex: 0 0 auto;
        color: var(--accent);
      }
      .host {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        color: var(--muted);
      }
      .track {
        height: 2px;
        width: 100%;
        overflow: hidden;
        border-radius: 2px;
        background: rgba(240, 237, 232, 0.09);
        margin-bottom: 24px;
      }
      .bar {
        height: 100%;
        width: 48%;
        border-radius: 2px;
        background: linear-gradient(90deg, rgba(200, 245, 66, 0.25), var(--accent));
        animation: slide 1.15s cubic-bezier(0.4, 0, 0.2, 1) infinite;
      }
      .actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        flex-wrap: wrap;
      }
      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 10px 18px;
        border-radius: var(--radius);
        background: var(--accent);
        color: #080808;
        font-size: 13.5px;
        font-weight: 600;
        letter-spacing: -0.01em;
        text-decoration: none;
        transition: opacity 150ms ease, transform 150ms ease;
      }
      .btn:hover { opacity: 0.92; transform: translateY(-1px); }
      .btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
      .back {
        font-size: 13px;
        color: var(--muted);
        text-decoration: none;
        transition: color 150ms ease;
      }
      .back:hover { color: var(--fg); }
      .back:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; border-radius: 2px; }
      .note {
        margin: 18px 0 0;
        text-align: center;
        font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 11.5px;
        color: var(--faint);
        transition: color 250ms ease;
      }
      .note.active { color: var(--muted); }
      @keyframes pulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.4; transform: scale(0.82); }
      }
      @keyframes slide {
        0% { transform: translateX(-100%); }
        100% { transform: translateX(220%); }
      }
      @media (max-width: 480px) {
        .card-head { padding: 16px 22px; }
        .card-body { padding: 24px 22px 24px; }
        .route { font-size: 11.5px; }
      }
      @media (prefers-reduced-motion: reduce) {
        .dot, .bar { animation: none; }
        .bar { width: 100%; background: var(--accent); }
      }
    </style>
  </head>
  <body>
    <div class="shell">
      <main class="card" role="status" aria-live="polite">
        <div class="card-head">
          <span class="brand">vishnujn.dev</span>
          <span class="status"><span class="dot" aria-hidden="true"></span><span id="status-label">Redirecting</span></span>
        </div>
        <div class="card-body">
          <h1 class="title">${safeTitle}</h1>
          <p class="subtitle">Opening live deployment &middot; ${safeProvider}</p>
          <p class="route" title="${safeTarget}">
            <span class="slug">/${safeSlug}</span>
            <span class="arrow" aria-hidden="true">&rarr;</span>
            <span class="host">${safeCompactHost}</span>
          </p>
          <div class="track" aria-hidden="true"><div class="bar"></div></div>
          <div class="actions">
            <a class="btn" href="${safeTarget}">Open App <span aria-hidden="true">&#8599;</span></a>
            <a class="back" href="/">&larr; Back to Portfolio</a>
          </div>
        </div>
      </main>
      <p class="note" id="wake-note">Taking longer than usual? The server may be waking up.</p>
    </div>
    <script>
      setTimeout(function () {
        var label = document.getElementById('status-label');
        var note = document.getElementById('wake-note');
        if (label) label.textContent = 'Waking server';
        if (note) note.className = 'note active';
      }, 2500);
    </script>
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
