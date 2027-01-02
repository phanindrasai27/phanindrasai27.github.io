# phanindrasai27.github.io

My personal site: who I am, what I have done, what I am doing now, and how to reach me. Built so a stranger gets the story in one screen and a sceptic can check every claim.

Live at https://phanindrasai27.github.io

## What is here

| Path | What it holds |
| --- | --- |
| `data/site.json` | All profile text: intro, Now, Work, skills, About, numbers with their sources, bios, design tokens |
| `data/oss.json` | Saved pull request counts, used when the live GitHub search fails |
| `content/work/*.md` | One file per project. `selected: true` puts it on the home page |
| `content/writing/*.md` | Posts. `draft: true` keeps one off the site |
| `src/style.css` | The design system |
| `src/app.js` | Dial, theme switch, command menu |
| `src/fonts/` | Instrument Sans and Fragment Mono, self hosted |
| `build.mjs` | Turns the above into HTML at the repository root. No dependencies |
| `assets/` | Generated files, plus the photo and the résumé PDF when they exist |
| `.github/workflows/build.yml` | Rebuilds on push to main and once a day |

The pages themselves (`index.html`, `work/`, `open-source/`, `experience/`, `about/`, `colophon/`, `writing/`, `404.html`, `sitemap.xml`, `robots.txt`) are generated. Edit the sources, never the output.

## Change something

All of this can be done in GitHub's web editor, including from a phone.

| To change | Edit |
| --- | --- |
| Intro, Now, Work, skills, Off the clock, About | `data/site.json` |
| Public email (shows up once filled) | `email` in `data/site.json` |
| Photo | add `assets/portrait.jpg`, set `"photo": "assets/portrait.jpg"` |
| Résumé PDF | generated from `/experience/`: `npm i puppeteer-core && npm run resume` writes `resume.pdf` |
| X profile | `links.x`. Leave it empty if that account is meant to stay apart from your job |
| A line such as what you are open to | `open_to` (hidden while empty) |
| Where a number comes from | `numbers` in `data/site.json` |
| A project | `content/work/<name>.md` (`selected: true` puts it on the home page) |
| A post | `content/writing/<name>.md` |

A post starts like this.

```
---
title: A title
date: 2027-01-10
summary: One line for the list.
draft: true
---
The post, in Markdown.
```

## Build it locally

Needs Git, Node 20 or newer, and Python for the preview.

```
git clone https://github.com/phanindrasai27/phanindrasai27.github.io
cd phanindrasai27.github.io
node build.mjs
python3 -m http.server 8000   # open http://localhost:8000
```

## The résumé PDF

`resume.pdf` is printed from the built `/experience/` page, so the PDF and the page carry the same data and the same print layout and cannot drift apart.

```
npm i puppeteer-core   # once
npm run resume         # builds, then prints resume.pdf
```

Run it after any change to `data/site.json`. It needs Chrome; the site build itself does not.

## The rebuild workflow

```
name: build
on:
  push:
    branches: [main]
    paths: ['content/', 'src/', 'data/**', 'build.mjs']
  schedule:
    - cron: '17 3 * * *'
  workflow_dispatch:
concurrency:
  group: build
  cancel-in-progress: false
permissions:
  contents: write
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: node build.mjs
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
      - name: Commit the rebuilt pages
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add -A
          if git diff --staged --quiet; then echo "nothing to rebuild"; exit 0; fi
          git commit -m "rebuild: pages from content [skip ci]"
          git push
```

## How to work on it

Work on a branch and open a pull request. Never push to main.

Before saying a change is done:

- Check every page at 390px and 1200px for sideways scroll and script errors.
- Run axe and get zero violations, in both themes.
- Run Lighthouse and get 95 or more in all four categories.
- Test every internal link and anchor.
- Send screenshots.
- Say what could not be verified.

The current state of those checks is on the site at https://phanindrasai27.github.io/colophon/

## Your own domain

An address like phanindrasai.com is the strongest single upgrade. Check whether it is free at a registrar first.

1. Verify the domain in your GitHub account first, which stops takeovers.
2. In the repository, Settings, Pages, enter the domain under Custom domain and save. Do this before touching DNS.
3. At the DNS provider add these records. No wildcard records.

| Type | Name | Values |
| --- | --- | --- |
| A | @ | 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153 |
| AAAA | @ | 2606:50c0:8000::153, 2606:50c0:8001::153, 2606:50c0:8002::153, 2606:50c0:8003::153 |
| CNAME | www | phanindrasai27.github.io |

4. Turn on Enforce HTTPS. It can take up to 24 hours to appear.
5. Change `BASE` at the top of `build.mjs` to the new address so search and share links match.

## Launch checklist

- [ ] Add your email to `data/site.json`
- [ ] Stop or restrict other agents on the repository
- [ ] Read every claim once and cut what you cannot explain
- [ ] Check your employer wording and what you may disclose
- [ ] Add a photo with location data removed
- [ ] Merge, then check the live site on your phone
- [ ] Link the site from LinkedIn and GitHub
- [ ] Buy a domain and enforce HTTPS (optional)
- [ ] Add Search Console and submit the sitemap

## Upkeep

- Monthly: update Now and the updated date.
- Every quarter: open the site on a phone and click every link.
- Before you apply anywhere: print `/experience/` and read it aloud.

## Versions

| Version | What it adds | What it needs from you |
| --- | --- | --- |
| 1.0 | The redesign: home, work, open source, experience, about, colophon, writing | Your email, then merge |
| 1.1 | Photo, résumé PDF, X link | The files and the link |
| 1.2 | Own domain, search listing, visitor counts | A domain purchase |
| 2.0 | Two or three posts and an RSS feed | Your drafts |
| 2.1 | A shelf for films, books and rides | Your lists |
| 3.0 | A live evals page fed from result files | Results you would defend |

## Making it legit

A site reads as real when a stranger can check it. In order of payoff.

**Proof**

- Keep only projects you can explain: what it does, one decision you made, one thing that failed. Many of these repositories were built with agents, and an interviewer will ask.
- Write down where each number comes from: 1,000+ dealers, 25+ dashboards, 100+ tickets, 8 VINs. They are on the colophon page.
- List your employer the way your offer letter does. If it says Entune, write "Royal Enfield, via Entune".
- Ask for two or three LinkedIn recommendations. Never write testimonials yourself.
- Add verification links to certificates that have them.

**Identity**

- One real photo, the same on the site, LinkedIn and GitHub.
- Your own domain, with an email address on it.
- Link the site from LinkedIn and your GitHub profile, and link back from the site.

**Employer and privacy**

- Check what you may say about internal systems. No dashboard screenshots and no dealer data. When unsure, describe the problem and the method, not the system.
- No phone number, home area, birthday, finances or health.
- Strip location data from photos before uploading. Phone photos often carry GPS, and this repository is public.
- Use a public email address kept separate from your main one.

**Search and sharing**

- Already in the build: page titles, descriptions, canonical links, Person data for search engines, sitemap and share image.
- Add the site to Google Search Console and submit `sitemap.xml`.
- Paste the link into a LinkedIn draft to check the preview.

**Speed**

Google's targets for Core Web Vitals are LCP within 2.5 seconds, INP within 200 milliseconds and CLS within 0.1, at the 75th percentile of visits. A lab run is not the same as real visitors. The lab scores are on the colophon page.

**Safety**

- Turn on two factor authentication for GitHub.
- Decide which agents may push to main, and remove the access of the rest.
- Never commit keys or tokens.

**Visitor counts, optional**

GoatCounter is free for personal sites and uses no cookies. If you add it, change the colophon, which now says there are no analytics.

## Writing

Writing is what will make the site yours. Simon Willison suggests two easy kinds of post: something you just learned, and something you just built. Neither has to be big.

Three first posts to write yourself:

1. What my model comparison could not measure. Only after the corrections are in.
2. One merged pull request, explained. The bug, how you found it, what the fix changes. Pick one you can walk through without notes.
3. One thing learned in Power BI or Copilot Studio. No employer data or screenshots.

For the Now section, keep Derek Sivers' `/now` rule: say what you are doing and date it.

## Master prompt for any coding agent

Paste this into Claude Code, Cursor or another agent when you want changes or a rebuild.

```
You are working on my personal website, a static site on GitHub Pages:
https://github.com/phanindrasai27/phanindrasai27.github.io

GOAL
A personal site, not a repository index. A stranger should learn who I am,
what I have done and how to reach me in one screen, and be able to check
every claim. Audience: recruiters, hiring managers, people from X,
open-source maintainers.

HOME PAGE ORDER
Name and one plain line, links, four figures. Then: Now, Work, Building,
Open source, Writing, Toolbox, Off the clock, Contact.
Other pages: /experience/ (printable one-page resume), /work/, /open-source/,
/about/, /colophon/. Keep these addresses.

DESIGN
Quiet single column, 680px, dark by default with a light theme.
Background #0f0f0e, text #ecebe5, one accent #f2a93b (light: #875000).
Instrument Sans for text, Fragment Mono for labels and numbers, self-hosted.
Motif is instruments: a speedometer-style tick ruler between sections and a
24-hour dial showing Chennai time. Numbered sections. Ctrl+K menu.
No shadows, decorative gradients, stock icons or emoji. Only the needle moves.

TECH
Plain HTML, CSS and a little JavaScript, built by build.mjs with no
dependencies. All profile text lives in data/site.json, projects in
content/work/*.md, posts in content/writing/*.md. No third-party requests.
Pages must read fine without JavaScript.

WRITING RULES
Direct and plain. No em dashes or double hyphens in any text. No hype words.
Do not invent facts, numbers, dates, quotes or hobbies. If something is
missing, ask me or leave the slot empty and hidden.

PRIVACY
Never publish my phone number, home area, finances, health or relationships.
No screenshots or data from my employer. Use only the email address I put in
data/site.json myself.
```

## What was checked

Last full pass: 2 January 2027.

- Every page at 390px and 1200px: no sideways scroll, no script errors.
- axe-core on every page in both themes: 0 violations.
- Lighthouse on every page, mobile and desktop: 100 in all four categories.
- Every internal link and anchor resolves.
