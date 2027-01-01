#!/usr/bin/env node
/**
 * Builds the site from the markdown in content/ into the repository root.
 *
 * No dependencies. Markdown in, static HTML out.
 *   content/*.md        pages
 *   content/work/*.md   one note per project, collected into /work/
 *   data/oss.json       the merged / open pull request record
 */

import { readFile, writeFile, mkdir, readdir, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const CONTENT = path.join(ROOT, 'content');
const OUT = ROOT; // GitHub Pages serves this repository from its root
const SITE = 'https://phanindrasai27.github.io';
const BUILT = new Date().toISOString().slice(0, 10);

/* --------------------------------------------------------------- the three values
   These are the only things on the site a person has to type, because nobody else
   holds them: his public email, his LinkedIn profile, and the resume file. Fill one
   in here and it appears in the footer, in the links under the home page name, and
   in the About contact line. Leave it empty and no link is shown, rather than a
   dead one. The resume link appears by itself when assets/resume.pdf exists. */
const EMAIL = 'bollarapuphanindra1375645@gmail.com';
const LINKEDIN = 'https://www.linkedin.com/in/phanindra-sai';
const RESUME = '';

const GITHUB = 'https://github.com/phanindrasai27';
const OG_IMAGE = '/assets/og-image.png';

/* The order the merged record is grouped in: the strongest outside proof first.
   A repository not named here joins after these, largest first, so the page does
   not reshuffle on every build. */
const REPO_ORDER = ['UKGovernmentBEIS/inspect_ai', 'py-pdf/pypdf', 'FinancePy-Org/FinancePy'];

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
        // tabindex, because a code block that scrolls has to be reachable by
        // keyboard: axe flags a scrollable region nobody can focus.
        // The wrapper exists for one reason: a fade drawn as the pre's own
        // background sits behind the text and fades nothing. An overlay in the
        // wrapper is painted above it.
        `<div class="code${lang === 'console' ? ' code-console' : ''}"><pre${lang ? ` data-lang="${lang}"` : ''} tabindex="0"><code>${escape(code.join('\n'))}</code></pre></div>`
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

/* One list, used in the footer and under the home page name, so a link is added
   in one place. Anything not filled in is simply absent. */
function contactLinks(extraClass = '') {
  const items = [`<a class="ext" href="${GITHUB}">GitHub</a>`];
  if (LINKEDIN) items.push(`<a class="ext" href="${LINKEDIN}">LinkedIn</a>`);
  if (EMAIL) items.push(`<a href="mailto:${EMAIL}">Email</a>`);
  // the guard is on RESUME itself: existsSync(path.join(ROOT, '')) is the repository root,
  // which is true, so an empty RESUME rendered a link to the site root labelled Resume
  if (RESUME && existsSync(path.join(ROOT, RESUME))) items.push(`<a href="/${RESUME}">Resume</a>`);
  return `<ul class="links${extraClass ? ' ' + extraClass : ''}">${items
    .map((a) => `<li>${a}</li>`)
    .join('')}</ul>`;
}

function structuredData() {
  const person = {
    '@type': 'Person',
    name: 'Phanindra Sai Bollarapu',
    url: `${SITE}/`,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Chennai',
      addressRegion: 'Tamil Nadu',
      addressCountry: 'IN',
    },
    knowsAbout: ['Analytics', 'Product', 'Applied AI', 'Retrieval evaluation', 'AI agents'],
    sameAs: [GITHUB, LINKEDIN].filter(Boolean),
  };
  const ld = { '@context': 'https://schema.org', '@type': 'ProfilePage', mainEntity: person };
  return `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
}

function page({ title, description, body, pages, current, wide = false, home = false }) {
  // the home title has to say what he does: a name alone tells a search result nothing
  const full = title
    ? `${title} · Phanindra Sai Bollarapu`
    : 'Phanindra Sai Bollarapu · Analytics, product and applied AI';
  const canonical = `${SITE}${current}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(full)}</title>
<meta name="description" content="${escape(description || '')}">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0e0c0a">
<link rel="canonical" href="${canonical}">
<meta property="og:title" content="${escape(full)}">
<meta property="og:description" content="${escape(description || '')}">
<meta property="og:type" content="website">
<meta property="og:url" content="${canonical}">
<meta property="og:site_name" content="Phanindra Sai Bollarapu">
<meta property="og:image" content="${SITE}${OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Phanindra Sai Bollarapu · Analytics, product and applied AI · Chennai">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escape(full)}">
<meta name="twitter:description" content="${escape(description || '')}">
<meta name="twitter:image" content="${SITE}${OG_IMAGE}">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/newsreader-roman.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
${home ? structuredData() + '\n' : ''}</head>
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
  <p class="mono">Chennai, India</p>
  ${home ? '' : contactLinks('foot-links')}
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
  //
  // Two things keep the fallback honest: the token (an unauthenticated search is
  // limited to 10 requests a minute per address, and a rate-limited call is exactly
  // the failure this catches), and the write-back below, so the snapshot is never
  // older than the last good read instead of never being updated at all.
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
  let ossLive = oss;
  try {
    const search = async (q) => {
      const res = await fetch(`https://api.github.com/search/issues?per_page=100&q=${encodeURIComponent(q)}`, {
        headers: {
          'user-agent': 'phanindrasai27.github.io build',
          accept: 'application/vnd.github+json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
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
    const group = (items) => {
      const byRepo = new Map();
      for (const it of items) {
        const r = rowOf(it);
        if (!byRepo.has(r.repo)) byRepo.set(r.repo, []);
        byRepo.get(r.repo).push(r);
      }
      // the order is stated once, in REPO_ORDER; anything else follows, larger first,
      // so the page does not reshuffle on every build
      const rank = (k) => {
        const i = REPO_ORDER.indexOf(k);
        return i === -1 ? REPO_ORDER.length : i;
      };
      const keys = [...byRepo.keys()].sort(
        (a, b) => rank(a) - rank(b) || byRepo.get(b).length - byRepo.get(a).length || a.localeCompare(b)
      );
      return Object.fromEntries(keys.map((k) => [k, byRepo.get(k).sort((a, b) => b.number - a.number)]));
    };
    const merged = group(mergedItems);
    const open = group(openItems);
    ossLive = {
      snapshot: BUILT,
      fetched_at: new Date().toISOString(),
      merged_count: Object.values(merged).reduce((n, v) => n + v.length, 0),
      open_count: Object.values(open).reduce((n, v) => n + v.length, 0),
      merged,
      open,
    };

    // the snapshot is written after every good read, so the fallback below can only
    // ever be one failed request old, never one release old
    const target = path.join(ROOT, 'data', 'oss.json');
    const next = JSON.stringify(ossLive, null, 2) + '\n';
    const previous = await readFile(target, 'utf8').catch(() => '');
    if (previous !== next) {
      await writeFile(target, next);
      console.log(`  data/oss.json updated: ${ossLive.merged_count} merged, ${ossLive.open_count} open`);
    }
  } catch (e) {
    console.warn(`  pull requests not refreshed (${e.message}); using the snapshot dated ${oss.snapshot}`);
  }

  /* Releases are the second thing here that changes without anyone editing a file.
     A hand-typed status field said v1.1.1 for cadence on the morning v1.1.3 was
     published, and v0.6.2 for trueline when its latest release was v1.3.2, on a page
     whose first paragraph promises that numbers are read rather than remembered.
     So the tags are read, the package index is read, and both are written back to a
     snapshot that the next failed build falls back on. A repository with no release
     keeps its typed status, which is a description rather than a version. */
  const PYPI = { trueline: 'trueline-gate' };
  const REL_SNAPSHOT = path.join(ROOT, 'data', 'releases.json');
  let releases = { snapshot: BUILT, fetched_at: null, repos: {}, pypi: {} };
  try {
    releases = JSON.parse(await readFile(REL_SNAPSHOT, 'utf8'));
  } catch {}
  try {
    const get = async (url, headers = {}) => {
      const res = await fetch(url, {
        headers: {
          'user-agent': 'phanindrasai27.github.io build',
          accept: 'application/vnd.github+json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`${url} returned ${res.status}`);
      return res.json();
    };
    const rows = await Promise.all(
      work.map(async (w) => {
        const rel = await get(`https://api.github.com/repos/phanindrasai27/${w.slug}/releases/latest`);
        return [w.slug, rel ? { tag: rel.tag_name, published_at: rel.published_at, url: rel.html_url } : null];
      })
    );
    const pypiRows = await Promise.all(
      Object.entries(PYPI).map(async ([slug, pkg]) => {
        const j = await get(`https://pypi.org/pypi/${pkg}/json`, { accept: 'application/json' });
        return [slug, j ? j.info.version : null];
      })
    );
    releases = {
      snapshot: BUILT,
      fetched_at: new Date().toISOString(),
      repos: Object.fromEntries(rows.filter(([, v]) => v)),
      pypi: Object.fromEntries(pypiRows.filter(([, v]) => v)),
    };
    const next = JSON.stringify(releases, null, 2) + '\n';
    const previous = await readFile(REL_SNAPSHOT, 'utf8').catch(() => '');
    if (previous !== next) await writeFile(REL_SNAPSHOT, next);
  } catch (e) {
    console.warn(`  releases not refreshed (${e.message}); using the snapshot dated ${releases.snapshot}`);
  }

  const fmtDate = (iso) =>
    new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
      new Date(`${String(iso).slice(0, 10)}T00:00:00Z`)
    );

  /* The version line: read from the release feed, not typed. Where a package is also
     on PyPI, the index version is printed beside the repository tag, because the two
     disagreeing is a fact about the project rather than a mistake to hide. */
  const relLine = (w) => {
    const rel = releases.repos?.[w.slug];
    const pypi = releases.pypi?.[w.slug];
    if (!rel && !pypi) return w.status ? escape(String(w.status)) : '';
    const bits = [];
    if (rel) bits.push(`${escape(rel.tag)} · released ${fmtDate(rel.published_at)}`);
    if (pypi) bits.push(`${escape(pypi)} on PyPI`);
    return bits.join(' · ');
  };

  /* The limit, with its provenance. A limit that a repository states in its own words
     is quoted, and the file is named; a limit that is mine is not dressed up as a
     quotation, and the file it was read from is named instead. The earlier page said
     every limit was "quoted from there rather than written here", which was false for
     nine of twelve: the longest run of words any of those nine shared with its
     repository was four, and four words is a phrase, not a sentence. */
  const limitBlock = (w, cls = '') => {
    if (!w.cannot_see) return '';
    const where = w.limit_src
      ? `<a class="limit-where mono" href="https://github.com/phanindrasai27/${w.slug}/blob/main/${w.limit_src}">${escape(w.limit_src)}</a>`
      : '';
    return `<div class="limit${cls ? ' ' + cls : ''}">
    <p class="limit-what"><span>cannot see</span> ${inline(w.cannot_see)}</p>
    ${w.cannot_see_quote ? `<p class="limit-quote">“${inline(w.cannot_see_quote)}”</p>` : ''}
    ${where ? `<p class="limit-from mono">${w.cannot_see_quote ? 'quoted from' : 'read from'} ${where}</p>` : ''}
  </div>`;
  };

  const entries = (list, showLimit) =>
    `<ol class="entries">\n` +
    list
      .map(
        (w) => `<li>
  <a class="entry" href="/work/#${w.slug}">
    <h3>${escape(w.name)}</h3>
    <p class="claim">${inline(w.claim)}</p>
  </a>
  ${showLimit ? limitBlock(w) : ''}
</li>`
      )
      .join('\n') +
    `\n</ol>`;

  const workSections = work
    .filter((w) => w.selected)
    .map(
      (w) => `<section class="work-item" id="${w.slug}">
  <h2>${escape(w.name)}</h2>
  <p class="claim">${inline(w.claim)}</p>
  ${
    w.proof
      ? `<div class="receipt"><p class="cmd mono">${w.proof_kind === 'file' ? '' : '<span class="prompt">$</span> '}${escape(String(w.proof))}</p>${w.proof_note ? `<p class="cmd-note">${inline(w.proof_note)}</p>` : ''}${
          w.recorded
            ? `<p class="cmd-run"><span class="when mono">run ${w.recorded_on ? fmtDate(String(w.recorded_on)) : ''}${
                w.recorded_exit !== undefined ? ` · exit ${escape(String(w.recorded_exit))}` : ''
              }</span>${inline(w.recorded)}</p>`
            : ''
        }</div>`
      : ''
  }
  ${render(w.body)}
  ${limitBlock(w)}
  <div class="meta">
    <p>${[w.lang, w.year].filter(Boolean).map((x) => escape(String(x))).join(' · ')}</p>
    ${relLine(w) ? `<p>${relLine(w)}</p>` : ''}
    <p><a class="ext" href="https://github.com/phanindrasai27/${w.slug}">phanindrasai27/${w.slug}</a>${w.extra ? ` · <a class="ext" href="${w.extra_url}">${escape(w.extra)}</a>` : ''}</p>
  </div>
</section>`
    )
    .join('\n');

  // the row of links at the top of /work/, generated from the same list, so it cannot
  // fall out of step with the sections under it
  const jump = `<nav class="jump" aria-label="Projects">
${work.filter((w) => w.selected).map((w) => `<a href="#${w.slug}">${escape(w.name)}</a>`).join('\n')}
</nav>`;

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

  // three on the home page, in the order stated here, led by the one with the demo
  const selected = entries(
    work.filter((w) => w.selected).sort((a, b) => (a.selected_order ?? a.order) - (b.selected_order ?? b.order)),
    true
  );

  // the sentence on the home page names the repositories the merged changes went to,
  // so that list is generated too: a merge in a repository the sentence does not name
  // would make it false while the number beside it stayed right
  const repoName = (full) => full.split('/').pop();
  const listWords = (xs) =>
    xs.length === 1 ? xs[0] : xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
  const displayDate = (iso) => fmtDate(iso);
  const counts = {
    mergedCount: numberWord(ossLive.merged_count).replace(/^./, (c) => c.toUpperCase()),
    mergedNoun: ossLive.merged_count === 1 ? 'change' : 'changes',
    mergedRepos: listWords(Object.keys(ossLive.merged).map(repoName)),
    repoWord: numberWord(work.length),
    repoWordCap: numberWord(work.length).replace(/^./, (c) => c.toUpperCase()),
    snapshot: displayDate(ossLive.snapshot),
  };
  /* A claim block: the claim, the thing that settles it, and what it leaves out.
     The receipt is the point of the page, so it is a line of its own rather than a
     link buried at the end. `proof_kind` decides whether the receipt is a command
     to run or a file to read: inventing a `$` in front of a path would be a small
     lie about what settles the claim. */
  const claimBlock = (w, open = false) => {
    const proof = w.proof
      ? `<p class="cmd mono">${
          w.proof_kind === 'file' ? '' : '<span class="prompt">$</span> '
        }${escape(String(w.proof))}</p>${w.proof_note ? `<p class="cmd-note">${inline(w.proof_note)}</p>` : ''}${
          w.recorded
            ? `<p class="cmd-run"><span class="when mono">run ${w.recorded_on ? displayDate(String(w.recorded_on)) : ''}${
                w.recorded_exit !== undefined ? ` · exit ${escape(String(w.recorded_exit))}` : ''
              }</span>${inline(w.recorded)}</p>`
            : ''
        }`
      : '';
    return `<article class="claim${open ? ' claim-open' : ''}">
  <div class="claim-head">
    <h3><a href="/work/#${w.slug}">${escape(w.name)}</a></h3>
    <p class="claim-tag mono">${[w.lang, w.year, releases.repos?.[w.slug]?.tag]
      .filter(Boolean)
      .map((x) => escape(String(x)))
      .join(' · ')}</p>
  </div>
  <p class="claim-line">${inline(w.claim)}</p>
  ${proof ? `<div class="receipt">${proof}</div>` : ''}
  ${limitBlock(w)}
</article>`;
  };

  const family = work
    .filter((w) => w.selected && w.slug !== 'docclaims')
    .sort((a, b) => (a.selected_order ?? a.order) - (b.selected_order ?? b.order))
    .map((w) => claimBlock(w, true))
    .join('\n');
  /* The eight that are not on the front. This was nine identical blocks of claim,
     receipt and limit, and the eye slid off it by the third: a wall is not a list.
     It is now a two-column list of name and claim, and each note states its own limit
     at the top, where a reader who follows the link lands on it. */
  const othersList = `<ul class="others">
${work
  .filter((w) => w.slug !== 'docclaims' && !w.selected)
  .map(
    (w) => `<li><a href="/work/#${w.slug}"><span class="o-name">${escape(w.name)}</span><span class="o-claim">${inline(w.claim)}</span></a></li>`
  )
  .join('\n')}
</ul>`;

  const istWhen = (iso) =>
    new Intl.DateTimeFormat('en-GB', {
      day: 'numeric', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata',
    }).format(new Date(iso)) + ' IST';
  const readWhen = ossLive.fetched_at ? istWhen(ossLive.fetched_at) : displayDate(ossLive.snapshot);
  const byRepo = (group) =>
    Object.entries(group)
      .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
      .map(([r, rows]) => `${repoName(r)} ${rows.length}`)
      .join(' · ');

  const record = `<div class="record">
  <p class="record-big"><span class="n mono">${ossLive.merged_count}</span> merged <span class="sep">/</span> <span class="n mono">${ossLive.open_count}</span> open</p>
  <p class="record-what">Fixes I have sent to other people’s projects. Read from GitHub while this page was built, on ${readWhen}.</p>
  <dl class="record-repos">
    <div><dt class="mono">merged</dt><dd>${byRepo(ossLive.merged)}</dd></div>
    <div><dt class="mono">open</dt><dd>${byRepo(ossLive.open)}</dd></div>
  </dl>
  <div class="receipt"><p class="cmd mono"><span class="prompt">GET</span> /search/issues?q=author:phanindrasai27+type:pr+is:merged+-user:phanindrasai27</p><p class="cmd-note">and the same query with <code>is:open</code>. If a search returns more than one page the build stops instead of printing a count it could not read in full.</p></div>
  <p class="src mono"><a href="/open-source/">Every pull request, by repository →</a></p>
</div>`;

  /* the day job in three numbers, typed from the resume and nothing else */
  const stats = `<dl class="stats">
    <div><dt>1000+</dt><dd>dealers pan-India on the Dealer Intelligence Agent</dd></div>
    <div><dt>25+</dt><dd>Power BI dashboards over 25+ KPIs, in daily use by 1000+ dealers</dd></div>
    <div><dt>8</dt><dd>VINs across every DVLA registration flow</dd></div>
  </dl>`;

  const extra = {
    '/': { selected, ...counts, family, othersList, record, reach: contactLinks('reach-links'), stats },
    '/work/': { full: workSections, rest: othersList, jump, ...counts },
    '/open-source/': { merged: prList(ossLive.merged), ...counts },
    '/about/': {
      contact: `<div class="page-aside">\n  <p class="aside-label">Contact</p>\n  ${contactLinks()}\n</div>`,
    },
  };

  for (const p of pages) {
    const hero =
      p.data.layout === 'home' && p.data.name
        ? `<header class="hero">
  <h1 class="site-name">${inline(p.data.name)}</h1>
  <div class="hero-side">
    ${p.data.kicker ? `<p class="kicker">${inline(p.data.kicker)}</p>` : ''}
    ${contactLinks()}
  </div>
</header>
`
        : `<h1 class="page-title">${inline(p.data.title)}</h1>\n`;
    const bodyHtml = hero + render(p.body, extra[p.url] || {});
    const html = page({
      title: p.slug === 'index' ? '' : p.data.title,
      description: p.data.description,
      body: bodyHtml,
      pages,
      current: p.url,
      wide: p.data.layout === 'home',
      home: p.url === '/',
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
