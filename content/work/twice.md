---
name: twice
slug: twice
order: 9
selected: false
lang: Rust
status: CI exit codes
year: 2026
claim: Re-runs an evaluation and fails CI if the published pass count does not hold.
cannot_see: whether the task set is any good. It checks a count.
limit_src: README.md
---
`twice` reruns an evaluation command, records the count, the spread across runs and which task IDs changed verdict, and returns an exit code CI can use. It calls no models and needs no keys.
