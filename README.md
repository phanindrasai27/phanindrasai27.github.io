# phanindrasai27.github.io

The source of [phanindrasai27.github.io](https://phanindrasai27.github.io).

The folder is shaped like an Obsidian vault. Notes in `content/` carry properties in
their frontmatter, one note per project, and the pages are assembled from them. Nothing
here is a journal: this repository holds the work, not the working-out.

## How it is built

```
content/           the notes. index, work, open-source, about, colophon
content/work/      one note per project: name, claim, limit, order, body
data/oss.json      the merged and open pull requests, read from GitHub
src/site.css       the whole stylesheet
src/fonts/         the full font files, before subsetting
build.mjs          markdown in, static HTML out. No dependencies
index.html, work/,   the built site. GitHub Pages serves this repository from its root,
about/, assets/      so the built pages sit beside the source that makes them
scripts/fonts.sh   subsets the fonts to the characters the content uses
```

```sh
node build.mjs      # rebuild the pages
npm run serve       # build, then serve the site on :8000
npm run fonts       # re-subset the fonts (needs fonttools and brotli)
```

## The receipts

The home page is a set of claims, and each one carries the thing that settles it: a
command to run, or a file to read. `proof` and `proof_note` on a project note are that
line, and `proof_kind` says which it is, so a path never gets a `$` in front of it. The
live block is read from GitHub while the page is built and says when; everything else
is quoted from a file in the repository it describes.

## Adding a project

Copy a note in `content/work/`, change the properties, run the build. `order` sets its
place in the list, `selected: true` puts it on the home page, `claim` is the one line
under its name, and `cannot_see` is the limit that sits under it. That last property is
the point of the page: every claim on this site says what it does not cover.

## Editing from a phone

The markdown can be edited directly on github.com. The build is a single command with no
dependencies, so it runs anywhere Node runs.

## What is deliberately not here

Journals, daily notes and the private half of the notes stay in the private vault. If a
piece of writing is not clearly meant for publication, it does not go in this repository.

## Type

Newsreader by Production Type and Fragment Mono, both SIL Open Font License, both
self-hosted and subset to the characters on the page. No third-party requests.
