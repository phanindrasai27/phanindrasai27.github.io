---
name: precedent
slug: precedent
order: 2
selected: true
lang: Python
status: keyless, standard library
year: 2026
claim: One wrong turn, frozen into a case that replays on every change.
cannot_see: a correct answer from a wrong one on data it has not seen. It is a regression harness, not an oracle.
---
Your agent got something wrong once. You fixed it. Nothing stops it coming back.

`precedent` takes the transcript of that turn, freezes it as a case, and replays the case against the agent on every change. Keyless, no model, no network, standard library only.

It is built for the failure that is hardest to notice: an answer that is fluent, cites a real passage, and is wrong. Nothing crashes, no test fails, and a person reading it nods.
