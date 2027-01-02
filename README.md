# phanindrasai27.github.io

My personal site: what I am doing now, work, projects, open source, writing and the rest.

One data file, a folder of Markdown and a small Node script with no dependencies. GitHub Actions rebuilds the pages on every push to main and once a day.

## Change something

All of this can be done in GitHub's web editor, including from a phone.

| To change | Edit |
| --- | --- |
| Intro, Now, Work, skills, Off the clock, About | `data/site.json` |
| Public email (shows up once filled) | `email` in `data/site.json` |
| Photo | add `assets/portrait.jpg`, set `"photo": "assets/portrait.jpg"` |
| Résumé PDF | add `assets/resume.pdf`, set `"resume": "assets/resume.pdf"` |
| X profile | `links.x` |
| A line such as what you are open to | `open_to` (hidden while empty) |
| A project | `content/work/<name>.md` (`selected: true` puts it on the home page) |
| A post | `content/writing/<name>.md` |

A post starts like this. `draft: true` keeps it off the site, though the file is still visible in this public repository.

```
---
title: A title
date: 2027-01-10
summary: One line for the list.
draft: true
---
The post, in Markdown.
```

## Build it

```
node build.mjs
python3 -m http.server 8000
```

The HTML pages, `assets/site.css`, `assets/app.js` and `assets/fonts/` are generated. Edit `data/`, `content/` or `src/` instead.
