---
name: trueline
slug: trueline
order: 3
selected: true
lang: Python
status: v0.4.2 on PyPI
year: 2026
claim: A gate that fails a build when retrieval got worse.
cannot_see: whether your retrieval is good. It catches a change that made it worse.
extra: trueline-gate on PyPI
extra_url: https://pypi.org/project/trueline-gate/
---
You change a chunker, re-import a folder, or add a week of meeting notes, and search gets quietly worse. No error, no failing test, nothing in the logs. The first you hear about it is someone who could not find a note they know exists.

`trueline` records a baseline of the questions your corpus can answer, re-runs them on every change, and exits 1 with the cause and the fix when one stops working. No key, no model, no network. It ships as a package:

```console
pip install trueline-gate
```
