---
layout: home
name: Phanindra Sai Bollarapu
kicker: Analytics, product and applied AI · Chennai
description: Phanindra Sai Bollarapu, Chennai. Analytics, product and applied AI, and tools that catch AI and search systems getting worse before a user does.
---

I work on data products and AI agents. Outside work, I build tools that catch AI and search systems getting worse before a user does.

Search stops finding a note after an import. A checker rejects a correct answer because someone else worded it. A test suite goes green over a change that gets reverted a week later. None of it throws an error.

:: Record

{{mergedCount}} {{mergedNoun}} of mine are merged into other people’s projects: {{mergedRepos}}. inspect_ai is the UK AI Security Institute’s evaluation framework. [The record](/open-source/)

:: Selected work

{{selected}}

:: A change that breaks search

```console
$ trueline gate --folder demo/corpus-v2
  now      110 docs  digest c21d92dc7c2e  (+50, -1)
  arm C  bm25           recall@5 0.93 -> 0.70   -0.22   FAIL
  paired  arm C  6 broke, 0 recovered of 6 questions that changed state  p=0.016 (alpha 0.05)

  6 of 46 dev questions regressed, 2 causes:
     2  near-duplicate dilution
     4  term flood
```

From `make demo-gate` in trueline, shortened. Fifty documents were added to a corpus of sixty-one and nothing errored: recall@5 fell from 0.93 to 0.70, six questions stopped finding their note, and the build exited 1 with the cause named.

:: Everything else

{{repoWord}} repositories in all: evaluation tools, a code Q&A app, a practice range and two Android apps. [See all of them](/work/)
