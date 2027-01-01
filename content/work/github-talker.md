---
name: github-talker
slug: github-talker
order: 8
selected: false
lang: TypeScript
status: Next.js
year: 2026
# This line says what eval/cite.mjs can prove and no more. What would restore a
# stronger claim here: a recorded run of the app answering a real question, checked
# in to the repository, or a live URL in its README. When one of those exists, edit
# this note because the evidence changed, not because the sentence reads better.
claim: Checks a citation against the checkout: the file, the line range, and the quoted code in those lines.
cannot_see_quote: The numbers above are a floor on grounding, not a measure of answer quality.
limit_src: eval/RESULTS.md
cannot_see: whether the app answers well. Nine answers prove the checker goes red, not that the retriever works, and the repository holds no recorded run.
---
The app itself needs a model key: Next.js and TypeScript, hybrid semantic and lexical retrieval, streamed answers with clickable citations, all server-side. What runs without one is the citation check, and that is the part which can be tested here.

```console
$ node eval/cite.mjs
  catches:      4/4 wrong citations rejected
  false alarms: 0/5 right citations rejected
  precision:    4/4 (100.0%)
  cost:         no key, no network: 0 calls, $0
```

Nine answers, one per citation, four of them wrong by construction: a file that was never indexed, a range past the end of a file, a quote that is not in the lines it names, and a line number off by one. It checks that the file exists, that the range exists, and that the quoted code is in those lines.

It does not read the model's prose or judge whether the cited lines answer the question, and no recorded answer from the app exists in the repository. Four out of four is a floor on grounding, not a measure of answer quality.
