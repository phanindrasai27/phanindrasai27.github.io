---
name: trueline
slug: trueline
proof: make demo-gate
recorded: the first gate passed, the second failed: 6 of 46 dev questions regressed, 2 causes named, exit 1
recorded_on: 2027-01-01
proof_kind: command
proof_note: from a clone: the first gate passes, the second must fail and name the cause
order: 3
selected: true
selected_order: 1
lang: Python
year: 2026
limit_src: README.md
cannot_see_quote: It scores retrieval, not answers. A passing gate says the right notes still surface, not that a generated answer would be good.
claim: Fails your CI build when a change makes search or RAG retrieval worse, and says why.
cannot_see: whether your retrieval was good to begin with. It scores retrieval, not answers.
extra: trueline-gate on PyPI
extra_url: https://pypi.org/project/trueline-gate/
---
You change a chunker, re-import a folder, or add a week of meeting notes, and search gets quietly worse. No error, no failing test, nothing in the logs. The first you hear about it is someone who could not find a note they know exists.

`trueline` records a baseline of the questions your corpus can answer, re-runs them on every change, and exits 1 with the cause and the fix when one stops working. No key, no model, no network. It ships as a package:

```console
pip install trueline-gate
```

## Recorded

Run on 1 January 2027 from a clean clone at `eba6c3b`, after `make clean`. The init block is cut where it repeats itself; every line that decides a verdict is here.

```console
python demo/make_demo.py
corpus-v1: 61 notes
corpus-v2: 110 documents, 30 restatements of 5 notes, 20 meeting notes, 1 removed
…
./trueline --state .trueline-demo gate --folder demo/corpus-v1
trueline gate  demo/corpus-v1
  baseline 2027-01-01T23:50  61 docs  digest 61b4aec97a42
  now      61 docs  digest 61b4aec97a42  (+0, -0)

  arm C  bm25           recall@5 0.93 -> 0.93   +0.00   ok
  latency  median 0.03 ms -> 0.03 ms  1.00x  (reported only)

  paired  arm C  no question changed state
  note: the baseline was built from this exact corpus, so nothing has moved. On a pull request pass --baseline-ref <base branch>.
  auto  lexical only: no embedding backend installed, so the dense arms are not gated. the `dense` extra (`pip install .[dense]`) adds them, offline after the first download

  no regression: every dev question that passed still passes
--- now the corpus that moved: the gate must exit 1 ---
trueline gate  demo/corpus-v2
  baseline 2027-01-01T23:50  61 docs  digest 61b4aec97a42
  now      110 docs  digest c21d92dc7c2e  (+50, -1)

  arm C  bm25           recall@5 0.93 -> 0.70   -0.22   FAIL
  latency  median 0.03 ms -> 0.03 ms  1.19x  (reported only)

  paired  arm C  6 broke, 0 recovered of 6 questions that changed state  p=0.016 (alpha 0.05)  distinguishable from noise
  auto  lexical only: no embedding backend installed, so the dense arms are not gated. the `dense` extra (`pip install .[dense]`) adds them, offline after the first download

  10 counting answer(s) moved because the corpus grew, which is arithmetic, not a regression: 3 to 9 (6 added notes mention it), 4 to 24 (20 added notes mention it), 4 to 24 (20 added notes mention it)
  re-baseline deliberately if the new counts are the ones you want to hold

  6 of 46 dev questions regressed, 2 causes:
     2  near-duplicate dilution    6 documents added since the baseline sit above the gold note and share 58%, 58%, 58% of their words with it
     4  term flood                 12 added notes contain 71%, 71%, 71% of the question's words and answer none of it; the gold note is now at rank 18

  first failure:
    q-lexical-010  What did I write about legal and wants?
    6 documents added since the baseline sit above the gold note and share 58%, 58%, 58% of their words with it
    fix: dedupe on ingest, keeping the newest copy of a near-identical note
    basis: measured (a negative result from building this tool: collapsing near-identical threads after ranking did not recover recall)

  exit 1: retrieval regressed against the stored baseline. `trueline explain <id>` for one question.
the gate failed the corpus that moved, as it must
```
