---
name: precedent
slug: precedent
proof: docs/research.md
proof_kind: file
proof_note: no single command settles it: eight experiments, each with its bar fixed before it ran, and what each check would have to do to be worth keeping
order: 2
selected: true
selected_order: 2
lang: Python
status: keyless, standard library
year: 2026
claim: Turns an agent’s past mistake into a check that runs again on every change.
cannot_see_quote: It does not measure the agent. A case set is a memory of failures, not a sample of behaviour.
limit_src: README.md
cannot_see: whether a new answer is correct. It needs the source documents to stay frozen.
---
Your agent got something wrong once. You fixed it. Nothing stops it coming back.

`precedent` takes the transcript of that turn, freezes it as a case, and replays the case against the agent on every change. Keyless, no model, no network, standard library only.

It is built for the failure that is hardest to notice: an answer that is fluent, cites a real passage, and is wrong. Nothing crashes, no test fails, and a person reading it nods.
