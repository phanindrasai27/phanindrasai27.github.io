---
name: trueline
slug: trueline
proof: make demo-gate
proof_kind: command
proof_note: from a clone: the first gate passes, the second must fail and name the cause
order: 3
selected: true
selected_order: 1
lang: Python
status: v0.6.2 in the repository, 0.4.2 on PyPI
year: 2026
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
