---
layout: home
name: Phanindra Sai Bollarapu
kicker: Analytics, product and applied AI · Chennai
description: Analytics, product and applied AI in Chennai. Tools that catch AI and search systems getting worse before a user does, and the evidence behind each claim.
---

I am an Associate Consultant (Analyst) at Royal Enfield in Chennai, where I build the analytics and the agents the sales side runs on: a multi-agent AI Field Visit System in Copilot Studio for Area Sales Managers, a Copilot Studio Dealer Intelligence Agent on Power BI semantic models for 1000+ dealers pan-India, and 25+ Power BI dashboards over 25+ KPIs, in daily use by 1000+ dealers.

Outside work, I build tools that catch AI and search systems getting worse before a user does.

Search stops finding a note after an import. A checker rejects a correct answer because someone else worded it. A test suite goes green over a change that gets reverted a week later. None of it throws an error.

Every number here comes from one of two places. A few are read from GitHub while the page is built, and say when. The rest are read out of the repository they describe, and each one names the file to open. Nothing is remembered, estimated, or rounded up.

:: Three of them

{{family}}

:: The study

# docclaims

How much of what a project says about itself is backed by something that runs?

Seventy-one Python and TypeScript projects with 8,000 to 20,000 stars, a band fixed before any repository was read so the population fits inside one enumerable result set. Two of the seventy-one run their own documentation as written. The median project has a check behind 31.2% of the claims that can be checked at all. Twenty-one have nothing behind anything.

```console
$ python3 docclaims.py path/to/repo
  yourproject: 63 claim units
  code-block claims  33 met  51.5% of checkable  [RELIABLE: 88/90 correct in three blind audits]
  prose claims       30 met  69.2% of checkable  [NOT RELIABLE: about 1 in 3 survives a blind read]
  executed as written (E1): 0 code-block units, 0 prose units
```

Static analysis only: it never executes the target's code and never writes to the repository. Every claim comes out with its grade, its file, its line, and the evidence string behind the grade. The block above is the shape of that output, with the study's audit figures in the brackets; your own repository gives you your own numbers. The study is frozen where a live number is not: [RESULTS.md](https://github.com/phanindrasai27/docclaims/blob/main/RESULTS.md) has the tables, [PREREGISTRATION.md](https://github.com/phanindrasai27/docclaims/blob/main/PREREGISTRATION.md) was written before any repository was read, and every change after that is in [DEVIATIONS.md](https://github.com/phanindrasai27/docclaims/blob/main/DEVIATIONS.md).

**What it cannot see.** The prose half did not survive its audits: about one in three prose claims survives a blind read, and three rule sets failed to fix it (kappa 0.757, 0.536, 0.418). The uncheckable share is an upper bound, not a measurement. [The paper](https://phanindrasai27.github.io/docclaims/) says so in its own words.

:: The record

{{record}}

:: The other eight

Each states its own limit at the top of its note, and names the file it was read from.

{{othersList}}

:: What this page cannot show

The record counts pull requests, not impact: a merged change can be one line, and the search API has no opinion about whether it was any good. It counts merges, not reviews: thirteen of the seventeen were merged with no review written on the pull request, which means none was recorded there, not that nobody looked. The study is a sample of seventy-one repositories, and the bucket the headline leans on is labelled NOT MEASURED.

Every project above states its own limit. Where the repository says it in its own words, that sentence is quoted and the file is named; where it does not, the line is mine, read from the file named under it. Where a claim has no command behind it, this page says that instead of grading it: one of the four has a file to read rather than a command to run, and the receipt says which.
