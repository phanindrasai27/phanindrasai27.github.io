#!/usr/bin/env node
/**
 * Builds the site from the markdown in content/ into docs/.
 *
 * No dependencies. Markdown in, static HTML out.
 *   content/*.md        pages
 *   content/work/*.md   one note per project, collected into /work/
 *   data/oss.json       the merged / open pull request record
 */

import { readFile, writeFile, mkdir, readdir, copyFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const CONTENT = path.join(ROOT, 'content');
const OUT = ROOT; // GitHub Pages serves this repository from its root
const SITE = 'https://phanindrasai27.github.io';
const BUILT = new Date().toISOString().slice(0, 10);

/* ------------------------------------------------------------------ frontmatter */

function frontmatter(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { data: {}, body: src };
  const data = {};
  let key = null;
  for (const raw of m[1].split('\n')) {
    if (!raw.trim()) continue;
    const item = raw.match(/^\s*-\s+(.*)$/);
    if (item && key) {
      if (!Array.isArray(data[key])) data[key] = [];
      data[key].push(unquote(item[1]));
      continue;
    }
    const kv = raw.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) {
      key = kv[1];
      const v = kv[2].trim();
      data[key] = v === '' ? [] : unquote(v);
    }
  }
  return { data, body: src.slice(m[0].length) };
}

function unquote(v) {
  const s = String(v).trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (/^\d+$/.test(s)) return Number(s);
  return s;
}

/* ------------------------------------------------------------------ inline */

const escape = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const state = { notes: [], sidenotes: 0, inlineVars: {} };

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen',
  'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

// the page writes its numbers as words, so the build has to as well
function numberWord(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
  return String(n);
}

function inline(text) {
  const tokens = [];
  const hold = (html) => {
    tokens.push(html);
    return `\u0000${tokens.length - 1}\u0000`;
  };

  let s = text;

  // {{word}} inside a sentence: values only, never HTML, so they can be escaped
  s = s.replace(/\{\{(\w+)\}\}/g, (m, k) => {
    const v = state.inlineVars?.[k];
    return typeof v === 'string' && !v.includes('<') ? v : m;
  });

  // code spans first, so nothing inside them is touched
  s = s.replace(/`([^`]+)`/g, (_, code) => hold(`<code>${escape(code)}</code>`));

  // sidenotes: ^[ ... ] with nesting
  s = s.replace(/\^\[((?:[^[\]]|\[[^\]]*\])*)\]/g, (_, inner) =>
    hold(`<span class="snote">${inline(inner)}</span>`)
  );

  s = escape(s);

  // links, wikilinks, footnote refs
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    const ext = /^https?:/.test(href);
    const cls = ext ? ' class="ext" rel="noopener"' : '';
    return `<a href="${href}"${cls}>${label}</a>`;
  });
  s = s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, slug, label) => {
    const target = slug.trim().toLowerCase().replace(/\s+/g, '-');
    return `<a href="/work/#${target}">${label || slug}</a>`;
  });
  s = s.replace(/\[\^([a-z0-9-]+)\]/gi, (_, id) => {
    const i = state.notes.findIndex((n) => n.id === id);
    const n = i + 1;
    return `<sup class="fn"><a id="fnref-${id}" href="#fn-${id}">${n}</a></sup>`;
  });

  // emphasis
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/(^|[\s(])_([^_\n]+)_/g, '$1<em>$2</em>');

  // restore tokens, repeating for nested ones
  let prev;
  do {
    prev = s;
    s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => tokens[Number(i)]);
  } while (s !== prev && s.includes('\u0000'));

  return s;
}

/* ------------------------------------------------------------------ blocks */

function blocks(src, vars = {}) {
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;

  const flushParagraph = (buf) => {
    if (buf.length) out.push(`<p>${inline(buf.join(' ').trim())}</p>`);
    buf.length = 0;
  };

  let para = [];

  while (i < lines.length) {
    const line = lines[i];

    if (/^\s*$/.test(line)) {
      flushParagraph(para);
      i++;
      continue;
    }

    // footnote definitions
    const fn = line.match(/^\[\^([a-z0-9-]+)\]:\s*(.*)$/i);
    if (fn) {
      flushParagraph(para);
      const existing = state.notes.find((n) => n.id === fn[1]);
      if (existing) existing.text = fn[2];
      else state.notes.push({ id: fn[1], text: fn[2] });
      i++;
      continue;
    }

    const raw = line.match(/^\{\{(\w+)\}\}$/);
    if (raw) {
      flushParagraph(para);
      out.push(vars[raw[1]] ?? '');
      i++;
      continue;
    }

    const label = line.match(/^::\s+(.*)$/);
    if (label) {
      flushParagraph(para);
      out.push(`<h2 class="label">${inline(label[1])}</h2>`);
      i++;
      continue;
    }

    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      flushParagraph(para);
      const level = h[1].length + 1; // # in markdown is h2 on the page: the site name is the h1
      const id = h[2]
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-');
      out.push(`<h${level} id="${id}">${inline(h[2])}</h${level}>`);
      i++;
      continue;
    }

    if (/^(---|\*\*\*)\s*$/.test(line)) {
      flushParagraph(para);
      out.push('<hr>');
      i++;
      continue;
    }

    if (/^```/.test(line)) {
      flushParagraph(para);
      const lang = line.replace(/```/, '').trim();
      const code = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      i++;
      out.push(
        `<pre${lang ? ` data-lang="${lang}"` : ''}><code>${escape(code.join('\n'))}</code></pre>`
      );
      continue;
    }

    if (/^>\s?/.test(line)) {
      flushParagraph(para);
      const quote = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) quote.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote><p>${inline(quote.join(' '))}</p></blockquote>`);
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      flushParagraph(para);
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ''));
        i++;
      }
      out.push(`<ul>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</ul>`);
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      flushParagraph(para);
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i++;
      }
      out.push(`<ol>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</ol>`);
      continue;
    }

    para.push(line);
    i++;
  }
  flushParagraph(para);
  return out.join('\n');
}

function footnotes() {
  if (!state.notes.length) return '';
  const items = state.notes
    .map(
      (n, i) =>
        `<li id="fn-${n.id}">${inline(n.text)} <a class="fn-back" href="#fnref-${n.id}" aria-label="Back to text">↩</a></li>`
    )
    .join('');
  return `<section class="footnotes" aria-label="Notes"><ol>${items}</ol></section>`;
}

function render(src, vars = {}) {
  state.notes = [];
  state.inlineVars = vars;
  for (const m of src.matchAll(/^\[\^([a-z0-9-]+)\]:\s*(.*)$/gim)) {
    state.notes.push({ id: m[1], text: m[2] });
  }
  const html = blocks(src, vars);
  return html + footnotes();
}

/* ------------------------------------------------------------------ layout */

function nav(pages, current) {
  return pages
    .filter((p) => p.data.nav)
    .sort((a, b) => (a.data.order ?? 99) - (b.data.order ?? 99))
    .map(
      (p) =>
        `<a href="${p.url}"${p.url === current ? ' class="here" aria-current="page"' : ''}>${p.data.nav}</a>`
    )
    .join('');
}

function page({ title, description, body, pages, current, wide = false, kicker = '' }) {
  const full = title ? `${title} — Phanindra Sai Bollarapu` : 'Phanindra Sai Bollarapu';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(full)}</title>
<meta name="description" content="${escape(description || '')}">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0e0c0a">
<meta property="og:title" content="${escape(full)}">
<meta property="og:description" content="${escape(description || '')}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}${current}">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/newsreader-roman.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
</head>
<body${wide ? ' class="is-home"' : ''}>
<a class="skip" href="#main">Skip to text</a>
<header class="head wrap">
  <a class="brand" href="/">Phanindra Sai Bollarapu</a>
  <nav class="nav">${nav(pages, current)}</nav>
</header>
<main id="main" class="wrap">
${body}
</main>
<footer class="foot wrap">
  <p class="mono">Chennai, India · <a class="ext" href="https://github.com/phanindrasai27">github.com/phanindrasai27</a></p>
  <p class="dim">Set in Newsreader and Fragment Mono. Markdown in, HTML out. No analytics, no cookies. <a href="/colophon/">Colophon</a></p>
</footer>
</body>
</html>
`;
}

/* ------------------------------------------------------------------ pages */

async function main() {
  const files = (await readdir(CONTENT)).filter((f) => f.endsWith('.md'));
  const workFiles = (await readdir(path.join(CONTENT, 'work'))).filter((f) => f.endsWith('.md'));

  const pages = [];
  for (const f of files) {
    const src = await readFile(path.join(CONTENT, f), 'utf8');
    const { data, body } = frontmatter(src);
    const slug = f.replace(/\.md$/, '');
    pages.push({ slug, data, body, url: slug === 'index' ? '/' : `/${slug}/` });
  }
  pages.sort((a, b) => (a.data.order ?? 99) - (b.data.order ?? 99));

  const work = [];
  for (const f of workFiles) {
    const src = await readFile(path.join(CONTENT, 'work', f), 'utf8');
    const { data, body } = frontmatter(src);
    work.push({ ...data, body, slug: data.slug || f.replace(/\.md$/, '') });
  }
  work.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

  const oss = JSON.parse(await readFile(path.join(ROOT, 'data', 'oss.json'), 'utf8'));

  // The counts are facts about GitHub, not about this file, and so is the list they
  // count. Both are fetched at build time: two search requests give the membership and
  // the state at once, which is cheaper than re-reading ten pull requests one at a
  // time, and it means a pull request opened by another lane appears without anyone
  // editing data/oss.json. On 31 Dec 2026 the typed counts said sixteen and ten while
  // FinancePy#687 had merged six hours after the snapshot, and three deepeval pull
  // requests opened the same day were missing from the list entirely.
  // A repository he owns is excluded, because the page is about other people's code.
  // If a request fails the snapshot in data/oss.json is used exactly as it stands and
  // the build says so, rather than printing a number nobody checked.
  let ossLive = oss;
  try {
    const search = async (q) => {
      const res = await fetch(`https://api.github.com/search/issues?per_page=100&q=${encodeURIComponent(q)}`, {
        headers: { 'user-agent': 'phanindrasai27.github.io build', accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error(`search "${q}" returned ${res.status}`);
      const j = await res.json();
      if (j.total_count > j.items.length) throw new Error(`search "${q}" has ${j.total_count} results, more than one page`);
      return j.items;
    };
    const [openItems, mergedItems] = await Promise.all([
      search('author:phanindrasai27 type:pr is:open -user:phanindrasai27'),
      search('author:phanindrasai27 type:pr is:merged -user:phanindrasai27'),
    ]);
    const rowOf = (it) => ({
      repo: it.repository_url.replace(/^https:\/\/api\.github\.com\/repos\//, ''),
      number: it.number,
      title: it.title,
      url: it.html_url,
    });
    const group = (items, previous) => {
      const byRepo = new Map();
      for (const it of items) {
        const r = rowOf(it);
        if (!byRepo.has(r.repo)) byRepo.set(r.repo, []);
        byRepo.get(r.repo).push(r);
      }
      // a repository the page already carries keeps its place; a new one joins after
      // them, larger first, so the order does not shuffle on every build
      const kept = Object.keys(previous).filter((k) => byRepo.has(k));
      const added = [...byRepo.keys()]
        .filter((k) => !kept.includes(k))
        .sort((a, b) => byRepo.get(b).length - byRepo.get(a).length || a.localeCompare(b));
      return Object.fromEntries(
        [...kept, ...added].map((k) => [k, byRepo.get(k).sort((a, b) => b.number - a.number)])
      );
    };
    const merged = group(mergedItems, oss.merged);
    const open = group(openItems, oss.open);
    ossLive = {
      merged,
      open,
      merged_count: Object.values(merged).reduce((n, v) => n + v.length, 0),
      open_count: Object.values(open).reduce((n, v) => n + v.length, 0),
      snapshot: new Intl.DateTimeFormat('en-GB', {
        day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata',
      }).format(new Date()),
    };
  } catch (e) {
    console.warn(`  pull requests not refreshed (${e.message}); using the snapshot dated ${oss.snapshot}`);
  }

  const entries = (list, showLimit) =>
    `<ol class="entries">\n` +
    list
      .map(
        (w) => `<li>
  <a class="entry" href="/work/#${w.slug}">
    <h3>${escape(w.name)}</h3>
    <p class="claim">${inline(w.claim)}</p>
  </a>
  ${showLimit && w.cannot_see ? `<p class="limit"><span>cannot see</span> ${inline(w.cannot_see)}</p>` : ''}
</li>`
      )
      .join('\n') +
    `\n</ol>`;

  const workSections = work
    .map(
      (w) => `<section class="work-item" id="${w.slug}">
  <h2>${escape(w.name)}</h2>
  <p class="claim">${inline(w.claim)}</p>
  ${render(w.body)}
  ${w.cannot_see ? `<p class="limit"><span>cannot see</span> ${inline(w.cannot_see)}</p>` : ''}
  <div class="meta">
    <p>${[w.lang, w.year].filter(Boolean).map((x) => escape(String(x))).join(' · ')}</p>
    ${w.status ? `<p>${escape(String(w.status))}</p>` : ''}
    <p><a class="ext" href="https://github.com/phanindrasai27/${w.slug}">phanindrasai27/${w.slug}</a>${w.extra ? ` · <a class="ext" href="${w.extra_url}">${escape(w.extra)}</a>` : ''}</p>
  </div>
</section>`
    )
    .join('\n');

  const prList = (group) =>
    Object.entries(group)
      .filter(([, rows]) => rows.length)
      .map(
        ([repo, rows]) => `<div class="repo">
  <h3>${escape(repo)} <span class="n">· ${rows.length}</span></h3>
  <ul class="prs">
    ${rows
      .map(
        (r) =>
          `<li><a href="${r.url}"><span class="num mono">#${r.number}</span> ${escape(r.title)}</a></li>`
      )
      .join('\n    ')}
  </ul>
</div>`
      )
      .join('\n');

  const selected = entries(work.filter((w) => w.selected), true);
  // the sentence on the home page names the repositories the merged changes went to,
  // so that list is generated too: a merge in a repository the sentence does not name
  // would make it false while the number beside it stayed right
  const repoName = (full) => full.split('/').pop();
  const listWords = (xs) =>
    xs.length === 1 ? xs[0] : xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
  const counts = {
    mergedCount: numberWord(ossLive.merged_count).replace(/^./, (c) => c.toUpperCase()),
    mergedNoun: ossLive.merged_count === 1 ? 'change' : 'changes',
    mergedRepos: listWords(Object.keys(ossLive.merged).map(repoName)),
    openCount: numberWord(ossLive.open_count),
    snapshot: ossLive.snapshot,
  };
  const extra = {
    '/': { selected, ...counts },
    '/work/': { all: workSections },
    '/open-source/': {
      merged: prList(ossLive.merged),
      open: prList(ossLive.open),
      ...counts,
    },
  };

  for (const p of pages) {
    const hero =
      p.data.layout === 'home' && p.data.name
        ? `<header class="hero">\n  <h1 class="site-name">${inline(p.data.name)}</h1>\n  ${p.data.kicker ? `<p class="kicker">${inline(p.data.kicker)}</p>` : ''}\n</header>\n`
        : `<h1 class="page-title">${inline(p.data.title)}</h1>\n`;
    const bodyHtml = hero + render(p.body, extra[p.url] || {});
    const html = page({
      title: p.slug === 'index' ? '' : p.data.title,
      description: p.data.description,
      body: bodyHtml,
      pages,
      current: p.url,
      wide: p.data.layout === 'home',
      kicker: p.data.kicker || '',
    });
    const dir = p.slug === 'index' ? OUT : path.join(OUT, p.slug);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'index.html'), html);
  }

  await mkdir(path.join(OUT, 'assets'), { recursive: true });
  await copyFile(path.join(ROOT, 'src', 'site.css'), path.join(OUT, 'assets', 'site.css'));

  await writeFile(
    path.join(OUT, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${SITE}${p.url}</loc><lastmod>${BUILT}</lastmod></url>`).join('\n')}
</urlset>
`
  );
  await writeFile(
    path.join(OUT, '404.html'),
    page({
      title: 'Not found',
      description: 'Nothing at this address.',
      body: `<h1 class="page-title">Nothing at this address</h1>
<p>The page you asked for is not here. <a href="/">Start again</a>, or read <a href="/work/">the work</a>.</p>`,
      pages,
      current: '',
    })
  );
  await writeFile(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
  await writeFile(path.join(OUT, '.nojekyll'), '');

  console.log(`built ${pages.length} pages, ${work.length} project notes → repository root`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
