---
name: swarmtest
slug: swarmtest
order: 5
selected: true
lang: Python
status: harness
year: 2026
claim: Evidence before a maintainer accepts a generated test.
cannot_see: whether mutation gates improve real test suites. The demo tests the harness, not the method.
---
`swarmtest` plans the work, runs each candidate test in its own git worktree, checks it with the combined suite, and then measures whether it fails against deliberate small code changes.

Each ticket gets a recorded accept or reject, instead of every generated file counting as a success.
