#!/usr/bin/env node
// Builds the site: data/site.json and content/ become HTML at the repo root. No dependencies.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const at = (p) => join(ROOT, p);
const read = (p) => readFileSync(at(p), 'utf8');
const write = (p, text) => {
  mkdirSync(dirname(at(p)), { recursive: true });
  writeFileSync(at(p), text);
};

const BASE = 'https://phanindrasai27.github.io';
const GH_USER = 'phanindrasai27';
const site = JSON.parse(read('data/site.json'));

// ---------- text ----------

const esc = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(s) {
  const code = [];
  const held = s.replace(/`([^`]+)`/g, (_, c) => `\u0000${code.push(c) - 1}\u0000`);
  return esc(held)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(code[i])}</code>`);
}

function markdown(src) {
  const html = [];
  let para = [];
  let list = [];
  let code = null;
  const flush = () => {
    if (para.length) html.push(`<p>${inline(para.join(' '))}</p>`);
    if (list.length) html.push(`<ul>${list.map((i) => `<li>${inline(i)}</li>`).join('')}</ul>`);
    para = [];
    list = [];
  };
  for (const line of src.trim().split('\n')) {
    if (code) {
      if (line.startsWith('```')) {
        html.push(`<pre tabindex="0"><code>${esc(code.join('\n'))}</code></pre>`);
        code = null;
      } else code.push(line);
      continue;
    }
    let m;
    if (line.startsWith('```')) {
      flush();
      code = [];
    } else if ((m = line.match(/^#{1,4}\s+(.*)$/))) {
      flush();
      html.push(`<h3>${inline(m[1])}</h3>`);
    } else if ((m = line.match(/^\s*[-*]\s+(.*)$/))) {
      if (para.length) flush();
      list.push(m[1]);
    } else if (!line.trim()) flush();
    else para.push(line.trim());
  }
  flush();
  return html.join('\n');
}

function parse(file) {
  const m = read(file).match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error(`${file}: missing frontmatter`);
  const meta = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2].trim();
  }
  return { ...meta, body: m[2] };
}

// ---------- content ----------

const mdFiles = (dir) => (existsSync(at(dir)) ? readdirSync(at(dir)).filter((f) => f.endsWith('.md')).sort() : []);

const projects = mdFiles('content/work').map((f) => parse(`content/work/${f}`));
const featured = projects.filter((p) => p.selected === 'true').sort((a, b) => a.selected_order - b.selected_order);
const others = projects.filter((p) => p.selected !== 'true');

// A post is content/writing/<slug>.md with title, date and summary. "draft: true" keeps it off the site.
const posts = mdFiles('content/writing')
  .map((f) => ({ slug: f.slice(0, -3), ...parse(`content/writing/${f}`) }))
  .filter((p) => p.draft !== 'true')
  .sort((a, b) => b.date.localeCompare(a.date));

// ---------- open source (live, with the saved snapshot as the floor) ----------

async function search(state) {
  const q = `is:pull-request author:${GH_USER} -user:${GH_USER} is:public ${state}`;
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'static-site-build' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const items = [];
  for (let page = 1; page <= 5; page++) {
    const url = `https://api.github.com/search/issues?q=${encodeURIComponent(q)}&per_page=100&page=${page}`;
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`GitHub search returned ${res.status}`);
    const json = await res.json();
    if (json.incomplete_results) throw new Error('GitHub search was incomplete');
    items.push(...json.items);
    if (items.length >= json.total_count) break;
  }
  return items;
}

function byRepo(items, previous = {}) {
  const repos = {};
  for (const it of items) {
    const repo = it.repository_url.split('/repos/')[1];
    (repos[repo] ||= []).push({ repo, number: it.number, title: it.title, url: it.html_url });
  }
  const order = [
    ...Object.keys(previous).filter((r) => repos[r]),
    ...Object.keys(repos).filter((r) => !previous[r]).sort(),
  ];
  return Object.fromEntries(order.map((r) => [r, repos[r].sort((a, b) => b.number - a.number)]));
}

const countPrs = (groups) => Object.values(groups).flat().length;

async function openSource() {
  const saved = JSON.parse(read('data/oss.json'));
  try {
    const merged = byRepo(await search('is:merged'), saved.merged);
    const open = byRepo(await search('is:open'), saved.open);
    if (countPrs(merged) < saved.merged_count) throw new Error('live result is smaller than the snapshot');
    if (JSON.stringify([merged, open]) === JSON.stringify([saved.merged, saved.open])) return saved;
    const fresh = {
      snapshot: new Date().toISOString().slice(0, 10),
      merged_count: countPrs(merged),
      open_count: countPrs(open),
      merged,
      open,
    };
    write('data/oss.json', JSON.stringify(fresh, null, 2) + '\n');
    return fresh;
  } catch (err) {
    console.warn(`open source: kept the saved snapshot (${err.message})`);
    return saved;
  }
}

// ---------- shared pieces ----------

const optionalFile = (p) => (p && existsSync(at(p)) ? `/${p}` : '');
const photo = optionalFile(site.photo);
const resume = optionalFile(site.resume);
const bare = (url) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

const contacts = [
  site.email && { label: 'Email', href: `mailto:${site.email}`, text: site.email },
  { label: 'LinkedIn', href: site.links.linkedin, text: bare(site.links.linkedin) },
  { label: 'GitHub', href: site.links.github, text: bare(site.links.github) },
  site.links.x && { label: 'X', href: site.links.x, text: bare(site.links.x) },
  resume && { label: 'Résumé', href: resume, text: 'PDF' },
].filter(Boolean);

const hasWriting = posts.length > 0 || (site.writing_links || []).length > 0;

const css = read('src/style.css');
const js = read('src/app.js');
const version = createHash('sha1').update(css + js).digest('hex').slice(0, 8);

const MARK = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7.5 24.5a12 12 0 1 1 17 0" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M16 16l6.5-6.5" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/><circle cx="16" cy="16" r="2.5" fill="var(--accent)"/></svg>`;

function commandMenu() {
  const entries = [
    ['Home', '/'],
    ['Now', '/#now'],
    ['Work', '/#work'],
    ['Building', '/#building'],
    ['Open source', '/#open-source'],
    ...(hasWriting ? [['Writing', '/#writing'], ['Writing, all posts', '/writing/']] : []),
    ['Off the clock', '/#off-the-clock'],
    ['Contact', '/#contact'],
    ['All projects', '/work/'],
    ['Résumé, printable', '/experience/'],
    ['About', '/about/'],
    ['Colophon', '/colophon/'],
    ...featured.map((p) => [`Project: ${p.name}`, `/work/#${p.slug}`]),
    ...contacts.map((c) => [c.label, c.href]),
  ];
  return `<dialog id="cmdk" aria-label="Command menu">
<input type="text" placeholder="Jump to" aria-label="Filter the menu" autocomplete="off" spellcheck="false">
<ul>${entries.map(([label, href]) => `<li><a href="${esc(href)}">${esc(label)}</a></li>`).join('')}<li><button type="button" data-theme-toggle>Switch light or dark</button></li></ul>
<p class="hint">↑ ↓ to move · Enter to open · Esc to close</p>
</dialog>`;
}

function page({ title, description, url, body, kind = '', extraHead = '' }) {
  const fullTitle = title ? `${title} · ${site.name}` : `${site.name} · ${site.tagline}`;
  const nav = [
    ['Work', '/#work'],
    ['Building', '/#building'],
    ...(hasWriting ? [['Writing', '/#writing']] : []),
    ['About', '/about/'],
  ];
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${BASE}${url}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${BASE}${url}">
<meta property="og:image" content="${BASE}/assets/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="color-scheme" content="dark light">
<meta name="theme-color" content="#0f0f0e">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/instrument-sans.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css?v=${version}">
<script>(function(d){d.classList.add('js');try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')d.dataset.theme=t}catch(e){}})(document.documentElement)</script>
${extraHead}<noscript><style>.dial { display: none }</style></noscript></head>
<body${kind ? ` class="${kind}"` : ''}>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
<a class="mark" href="/" aria-label="${esc(site.name)}, home">${MARK}<span>${esc(site.name.toLowerCase())}</span></a>
<nav aria-label="Main">${nav.map(([l, h]) => `<a href="${h}">${l}</a>`).join('')}</nav>
<div class="tools"><button type="button" data-cmdk-open aria-label="⌘K, open command menu">⌘K</button><button type="button" data-theme-toggle aria-label="Switch light or dark">◐</button></div>
</header>
<main id="main">
${body}
</main>
<footer>
<span>${esc(site.full_name)}, ${esc(site.location)}</span>
<span>Updated ${esc(site.updated)} · <a href="/colophon/">Colophon</a></span>
</footer>
${commandMenu()}
<script src="/assets/app.js?v=${version}" defer></script>
</body>
</html>
`;
}

// A 24 hour dial, drawn like a tachometer, with the needle on Chennai time.
function dial() {
  const point = (deg, r) => {
    const a = (deg * Math.PI) / 180;
    return [(60 + Math.sin(a) * r).toFixed(2), (60 - Math.cos(a) * r).toFixed(2)];
  };
  let marks = '';
  for (let i = 0; i <= 48; i++) {
    const deg = -135 + (270 * i) / 48;
    const [cls, length] = i % 12 === 0 ? ['major', 9] : i % 2 === 0 ? ['hour', 5.5] : ['half', 3];
    const [x1, y1] = point(deg, 56);
    const [x2, y2] = point(deg, 56 - length);
    marks += `<line class="${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  }
  const numbers = [0, 6, 12, 18, 24]
    .map((hour, i) => {
      const [x, y] = point(-135 + i * 67.5, 38);
      return `<text x="${x}" y="${y}">${hour}</text>`;
    })
    .join('');
  return `<figure class="dial">
<svg viewBox="0 0 120 120" aria-hidden="true">${marks}${numbers}<g class="needle" data-needle><line x1="60" y1="66" x2="60" y2="14"/></g><circle class="hub" cx="60" cy="60" r="4"/></svg>
<figcaption><span data-clock></span> IST<br>Chennai</figcaption>
</figure>`;
}

const points = (list) => `<ul class="points">${list.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`;
const groups = (job) =>
  job.groups.map((g) => `${g.title ? `<h4>${esc(g.title)}</h4>` : ''}${points(g.points)}`).join('');

function job(j, { collapsed }) {
  return `<article class="job">
<div class="row"><h3>${esc(j.org)} <span class="soft">${esc(j.org_note || '')}</span></h3><p class="dates">${esc(j.from)} to ${esc(j.to)}</p></div>
<p class="role">${esc(j.role)} · ${esc(j.place)}</p>
${collapsed ? `<p>${esc(j.summary)}</p>\n<details><summary>What I did</summary>${groups(j)}</details>` : groups(j)}
</article>`;
}

const external = (links) =>
  `<ul class="rows">${links.map((c) => `<li><a href="${esc(c.href)}"><span>${esc(c.label)}</span><span>${esc(c.text)}</span></a></li>`).join('')}</ul>`;

const offClock = () =>
  `<ul class="off">${site.off_clock.map(([k, v]) => `<li><strong>${esc(k)}</strong><span>${esc(v)}</span></li>`).join('')}</ul>`;

const toolbox = () =>
  `<dl class="toolbox">${site.toolbox.map(([k, v]) => `<div><dt class="label">${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;

const education = () => {
  const e = site.education;
  return `<p class="edu"><strong>${esc(e.school)}</strong><br>${esc(e.degree)} · ${esc(e.year)} · ${esc(e.score)}</p>`;
};

// ---------- pages ----------

function home(oss) {
  const readouts = site.readouts
    .map(([value, label]) => `<li><strong>${esc(value.replace('{merged}', oss.merged_count))}</strong><span>${esc(label)}</span></li>`)
    .join('');

  const hero = `<div class="hero">
<div class="hero-head">
${photo ? `<img class="portrait" src="${photo}" width="72" height="72" alt="${esc(site.name)}">\n` : ''}<h1>${esc(site.name)}</h1>
<p class="tag">${esc(site.tagline)}</p>
</div>
${dial()}
<p class="intro">${esc(site.intro)}</p>
${site.open_to ? `<p class="status">${esc(site.open_to)}</p>\n` : ''}<ul class="links">${contacts.map((c) => `<li><a href="${esc(c.href)}">${esc(c.label)}</a></li>`).join('')}</ul>
<ul class="readouts">${readouts}</ul>
<p class="sources">Every number here has a source: <a href="/colophon/#numbers">where these come from</a>.</p>
</div>`;

  const now = `<ul class="now">${site.now.map(([k, v]) => `<li><span class="label">${esc(k)}</span><p>${esc(v)}</p></li>`).join('')}</ul>`;

  const work = `${site.work.map((j) => job(j, { collapsed: true })).join('\n')}
${education()}`;

  const building = `<p>${esc(site.building_intro)}</p>
<ul class="cards">${featured
    .map(
      (p) => `<li><a class="card" href="/work/#${p.slug}"><span class="card-name">${esc(p.name)}</span><span>${inline(p.claim)}</span><span class="card-meta">${esc([p.lang, p.year].filter(Boolean).join(' · '))}</span></a></li>`,
    )
    .join('')}</ul>
<ul class="chips">${others.map((p) => `<li><a href="/work/#${p.slug}">${esc(p.name)}</a></li>`).join('')}</ul>
<p class="note"><strong>Earlier.</strong> ${esc(site.earlier)} <a href="${esc(site.links.notion)}">Older portfolio</a></p>`;

  const highlights = Object.values(oss.merged).map((list) => list[0]).slice(0, 5);
  const openSourceSection = `<p>${oss.merged_count} pull requests merged into other people's projects, ${oss.open_count} more open.</p>
<ul class="list">${highlights.map((pr) => `<li><a href="${esc(pr.url)}"><span class="kicker">${esc(pr.repo)}</span><span class="title">${esc(pr.title)}</span></a></li>`).join('')}</ul>
<p><a class="more" href="/open-source/">All pull requests →</a></p>`;

  const writing = `<ul class="list">${[
    ...posts.map((p) => ({ kind: p.date, title: p.title, summary: p.summary, url: `/writing/${p.slug}/` })),
    ...(site.writing_links || []),
  ]
    .map((w) => `<li><a href="${esc(w.url)}"><span class="kicker">${esc(w.kind)}</span><span class="title">${esc(w.title)}</span><span class="sum">${esc(w.summary || '')}</span></a></li>`)
    .join('')}</ul>`;

  const contact = `<p class="lead">${site.email ? 'Email is the quickest way to reach me.' : 'Find me on LinkedIn or GitHub.'}</p>
${external(contacts)}`;

  const sections = [
    ['now', 'Now', now, site.updated],
    ['work', 'Work', work],
    ['building', 'Building', building],
    ['open-source', 'Open source', openSourceSection],
    hasWriting && ['writing', 'Writing', writing],
    ['toolbox', 'Toolbox', toolbox()],
    ['off-the-clock', 'Off the clock', offClock()],
    ['contact', 'Contact', contact],
  ]
    .filter(Boolean)
    .map(
      ([id, title, body, aside], i) => `<section id="${id}" aria-labelledby="${id}-h">
<h2 id="${id}-h"><span class="num">${String(i + 1).padStart(2, '0')}</span>${title}${aside ? `<span class="aside">${esc(aside)}</span>` : ''}</h2>
${body}
</section>`,
    )
    .join('\n');

  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: site.full_name,
    url: `${BASE}/`,
    jobTitle: site.work[0].role,
    worksFor: { '@type': 'Organization', name: site.work[0].org },
    alumniOf: site.education.school,
    sameAs: [site.links.github, site.links.linkedin, site.links.x].filter(Boolean),
  };

  return page({
    description: site.intro,
    url: '/',
    body: `${hero}\n${sections}`,
    extraHead: `<script type="application/ld+json">${JSON.stringify(person).replace(/</g, '\\u003c')}</script>\n`,
  });
}

const pageHead = (title, lead) =>
  `<div class="page-head"><h1>${esc(title)}</h1>${lead ? `<p>${esc(lead)}</p>` : ''}</div>`;

function projectsPage() {
  const item = (p) => `<article class="project" id="${p.slug}">
<h2>${esc(p.name)}</h2>
<p class="claim">${inline(p.claim)}</p>
<p class="meta">${esc([p.lang, p.status, p.year].filter(Boolean).join(' · '))}</p>
<p class="limit"><span class="label">Cannot see</span>${inline(p.cannot_see || '')}</p>
<details><summary>Read more</summary><div class="prose">${markdown(p.body)}</div></details>
<p><a class="more" href="https://github.com/${GH_USER}/${p.slug}">Code on GitHub →</a></p>
</article>`;
  return page({
    title: 'Projects',
    description: 'Tools built outside work, mostly for checking whether software does what it claims.',
    url: '/work/',
    body: `${pageHead('Projects', 'Tools I build outside work. Each one says what it cannot see.')}
${[...featured, ...others].map(item).join('\n')}`,
  });
}

function openSourcePage(oss) {
  const block = (heading, byName) => `<section><h2>${heading}</h2>
<ul class="list">${Object.values(byName)
    .flat()
    .map((pr) => `<li><a href="${esc(pr.url)}"><span class="kicker">${esc(pr.repo)} #${pr.number}</span><span class="title">${esc(pr.title)}</span></a></li>`)
    .join('')}</ul></section>`;
  return page({
    title: 'Open source',
    description: 'Pull requests to other people\u2019s projects.',
    url: '/open-source/',
    body: `${pageHead('Open source', `Pull requests to other people's projects, as of ${oss.snapshot}.`)}
${block(`Merged (${oss.merged_count})`, oss.merged)}
${block(`Open (${oss.open_count})`, oss.open)}`,
  });
}

function resumePage() {
  return page({
    title: 'Experience',
    description: `${site.full_name}: ${site.work[0].role} at ${site.work[0].org}. Roles, skills and education.`,
    url: '/experience/',
    kind: 'resume',
    body: `<div class="page-head">
<h1>${esc(site.full_name)}</h1>
<p>${esc(site.tagline)} · ${esc(site.location)}</p>
<p class="inline-links">${contacts.filter((c) => c.label !== 'Résumé').map((c) => `<a href="${esc(c.href)}">${esc(c.text === 'PDF' ? c.label : c.text)}</a>`).join('')}<a href="${BASE}/">${bare(BASE)}</a></p>
<button type="button" class="print" data-print>Print or save as PDF</button>
</div>
<section><h2>Experience</h2>
${site.work.map((j) => job(j, { collapsed: false })).join('\n')}</section>
<section><h2>Projects</h2>
<ul class="points">${featured.map((p) => `<li><a href="/work/#${p.slug}">${esc(p.name)}</a>: ${inline(p.claim)}</li>`).join('')}<li class="no-print">Earlier: ${esc(site.earlier)}</li></ul></section>
<section><h2>Skills</h2>${toolbox()}</section>
<section><h2>Education</h2>${education()}</section>
<section><h2>Certifications</h2><p class="edu">${site.certifications.map(esc).join(' · ')}</p></section>`,
  });
}

function aboutPage() {
  return page({
    title: 'About',
    description: `About ${site.full_name}, ${site.location}.`,
    url: '/about/',
    body: `${pageHead('About', '')}
<div class="prose about">${site.about.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
<section><h2>Off the clock</h2>${offClock()}</section>
<section><h2>Elsewhere</h2>${external(contacts)}</section>`,
  });
}

function colophonPage(oss) {
  const facts = (rows) =>
    `<dl class="facts">${rows.map(([k, v]) => `<div><dt>${inline(k)}</dt><dd>${inline(v)}</dd></div>`).join('')}</dl>`;

  const numbers = facts((site.numbers || []).map(([value, source]) => [value.replace('{merged}', oss.merged_count), source]));

  const colours = `<dl class="facts">${site.design.colours
    .map(
      ([token, dark, light, use]) =>
        `<div><dt><span class="swatch" style="background:${esc(dark)}"></span><code>${esc(token)}</code></dt><dd><code>${esc(dark)}</code> dark, <code>${esc(light)}</code> light. ${esc(use)}.</dd></div>`,
    )
    .join('')}</dl>`;

  const checked = facts(site.checked.items.map(([what, result]) => [what, result]));
  const upkeep = facts(site.upkeep);

  return page({
    title: 'Colophon',
    description: 'How this site is made, what it was checked against, and where the numbers come from.',
    url: '/colophon/',
    body: `${pageHead('Colophon', 'How this site is made, what it was checked against, and where the numbers come from.')}
<section><h2>How it is built</h2>
<div class="prose about">
<p>One data file, one folder of Markdown and a small Node script with no dependencies. GitHub Actions rebuilds every page on a push to main and once a day, which is what keeps the open source counts current.</p>
<p>The text lives in <code>data/site.json</code>. Projects are files in <code>content/work/</code> and posts in <code>content/writing/</code>. The script writes plain HTML at the repository root and GitHub Pages serves it. No framework, no build service, no third party requests.</p>
<p>Type is <a href="https://github.com/Instrument/instrument-sans">Instrument Sans</a> and Fragment Mono, served from this site. The dial beside my name reads the time in Chennai.</p>
<p>A little JavaScript runs the dial, the theme switch and the command menu. Every page reads fine without it.</p>
<p>The résumé PDF behind the Résumé button is printed from <code>/experience/</code> with the same data and the same print layout, so the two cannot say different things.</p>
<p><a href="https://github.com/${GH_USER}/${GH_USER}.github.io">Source on GitHub</a>, with <a href="https://github.com/${GH_USER}/${GH_USER}.github.io/blob/main/README.md">notes on changing anything</a>.</p>
</div></section>
<section id="numbers"><h2>Where the numbers come from</h2>
<p class="note">Each figure on the home page, and the record behind it.</p>
${numbers}
</section>
<section><h2>What was checked</h2>
<p class="note">Last full pass: ${esc(site.checked.date)}. Every page, in both themes.</p>
${checked}
</section>
<section><h2>The design</h2>
<h3>Colour</h3>
${colours}
<h3>Type and spacing</h3>
${facts(site.design.type)}
${facts(site.design.spacing)}
<p class="note">One motif, instruments: a tick scale between sections and a 24 hour dial. Nothing else is decoration. Only the needle moves, and it stops for anyone who prefers reduced motion.</p>
</section>
<section><h2>Bios and profile lines</h2>
<p class="note">The same story in the lengths other places ask for, so the site, LinkedIn and GitHub say one thing.</p>
${['one_line', 'short', 'long', 'linkedin_headline', 'github_bio', 'signature']
      .filter((k) => site.bios[k])
      .map((k) => `<p class="label">${esc((site.bios_labels || {})[k] || k)}</p>\n<div class="bio">${esc(site.bios[k])}</div>`)
      .join('\n')}
</section>
<section><h2>Privacy</h2>
<div class="prose">
<p>No phone number, home area, birthday, finances or health on this site. Nothing from my employer's systems, no dashboard screenshots and no dealer data. No analytics, no cookies and no third party requests.</p>
<p>The only contact details are the ones listed on the home page.</p>
</div></section>
<section><h2>Upkeep</h2>
${upkeep}
</section>`,
  });
}

function writingIndexPage() {
  const items = [
    ...posts.map((p) => ({ kind: p.date, title: p.title, summary: p.summary, url: `/writing/${p.slug}/` })),
    ...(site.writing_links || []),
  ];
  return page({
    title: 'Writing',
    description: 'What I measure, and what it turned up.',
    url: '/writing/',
    body: `${pageHead('Writing', 'What I measure, and what it turned up.')}
<ul class="list">${items
      .map(
        (w) => `<li><a href="${esc(w.url)}"><span class="kicker">${esc(w.kind)}</span><span class="title">${esc(w.title)}</span><span class="sum">${esc(w.summary || '')}</span></a></li>`,
      )
      .join('')}</ul>`,
  });
}

function writingPages() {
  for (const p of posts) {
    write(
      `writing/${p.slug}/index.html`,
      page({
        title: p.title,
        description: p.summary,
        url: `/writing/${p.slug}/`,
        body: `${pageHead(p.title, p.date)}\n<article class="prose post">${markdown(p.body)}</article>`,
      }),
    );
  }
}

// ---------- build ----------

const oss = await openSource();

write('index.html', home(oss));
write('work/index.html', projectsPage());
write('open-source/index.html', openSourcePage(oss));
write('experience/index.html', resumePage());
write('about/index.html', aboutPage());
write('colophon/index.html', colophonPage(oss));
if (hasWriting) write('writing/index.html', writingIndexPage());
writingPages();
write(
  '404.html',
  page({
    title: 'Not found',
    description: 'This page does not exist.',
    url: '/404.html',
    body: `${pageHead('Wrong turn', 'This page does not exist.')}\n<p><a class="more" href="/">Back to the start →</a></p>`,
  }),
);

const urls = [
  '/',
  '/experience/',
  '/work/',
  '/open-source/',
  '/about/',
  '/colophon/',
  ...(hasWriting ? ['/writing/'] : []),
  ...posts.map((p) => `/writing/${p.slug}/`),
];
write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${BASE}${u}</loc></url>`).join('\n')}\n</urlset>\n`,
);
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${BASE}/sitemap.xml\n`);

write('assets/site.css', css);
write('assets/app.js', js);
mkdirSync(at('assets/fonts'), { recursive: true });
for (const f of readdirSync(at('src/fonts'))) copyFileSync(at(`src/fonts/${f}`), at(`assets/fonts/${f}`));

console.log(`built: ${urls.length} pages, ${projects.length} projects, ${oss.merged_count} merged and ${oss.open_count} open PRs`);
