---
name: swarmtest
slug: swarmtest
order: 5
selected: false
lang: Python
status: harness
year: 2026
claim: Checks whether a generated test catches planted bugs before you accept it.
cannot_see: whether the method improves real test suites. The demo only tests the harness.
limit_src: README.md
---
`swarmtest` plans the work, runs each candidate test in its own git worktree, checks it with the combined suite, and then measures whether it fails against deliberate small code changes.

Each ticket gets a recorded accept or reject, instead of every generated file counting as a success.
