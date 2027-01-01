---
layout: home
name: Phanindra Sai Bollarapu
kicker: Analytics, product and applied AI · Chennai
description: Analytics, product and applied AI in Chennai. Tools that catch AI and search systems getting worse before a user does, and the evidence behind each claim.
---

I work on data products and AI agents. Outside work, I build tools that catch AI and search systems getting worse before a user does.

Search stops finding a note after an import. A checker rejects a correct answer because someone else worded it. A test suite goes green over a change that gets reverted a week later. None of it throws an error.

Every number below is either read from GitHub while this page is built, or quoted from a file in the repository it describes. Each one says which, and where to look.

:: The argument

# docclaims

How much of what a project says about itself is backed by something that runs?

Two of seventy-one of the most-starred active Python and TypeScript projects on GitHub run any of their own documentation. The median project has a check behind 31% of what it claims. Twenty-one of the seventy-one have nothing behind anything.

That is a study, so it is frozen where a live number is not: the tables are in [RESULTS.md](https://github.com/phanindrasai27/docclaims/blob/main/RESULTS.md), the design was frozen before any repository was read in [PREREGISTRATION.md](https://github.com/phanindrasai27/docclaims/blob/main/PREREGISTRATION.md), and every change after that is in [DEVIATIONS.md](https://github.com/phanindrasai27/docclaims/blob/main/DEVIATIONS.md).

```console
$ python3 docclaims.py path/to/repo
  yourproject: 63 claim units
  code-block claims  33 met  51.5% of checkable  [RELIABLE: 88/90 correct in three blind audits]
  prose claims       30 met  69.2% of checkable  [NOT RELIABLE: about 1 in 3 survives a blind read]
  executed as written (E1): 0 code-block units, 0 prose units
```

Static analysis only: it never executes the target's code and never writes to the repository. Every claim comes out with its grade, its file, its line, and the evidence string that justifies the grade. The block above is the shape of that output, with the audit figures from the study in the brackets; your own repository gives you your own numbers.

**What it cannot see.** The prose half did not survive its audits. About one in three prose claims survives a blind read, and three successive rule sets failed to fix it (kappa 0.757, 0.536, 0.418). The uncheckable share is an upper bound, not a measurement, and it is labelled that way on the page and in the paper rather than quoted as a finding. [The paper](https://phanindrasai27.github.io/docclaims/) says so in its own words.

:: Three of them

{{family}}

:: The record

{{record}}

:: The other eight

{{othersList}}

:: What this page cannot show

The record above counts pull requests, not impact: a merged change can be one line, and the search API has no opinion about whether it was any good. The study numbers are a sample of seventy-one repositories, and the bucket the headline leans on is labelled NOT MEASURED.

Each project above states its own limit, in its own repository, and the line under its claim is quoted from there rather than written here. Where a claim has no command behind it, this page says that instead of grading it: one of the three has a file to read rather than a command to run, and the receipt says which.
