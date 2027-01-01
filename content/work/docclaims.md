---
name: docclaims
slug: docclaims
order: 0
selected: true
selected_order: 0
lang: Python
status: 71 repositories measured
year: 2026
claim: Grades how much of what a project says about itself is backed by something that runs.
cannot_see_quote: The uncheckable share is an upper bound, not a measurement.
limit_src: README.md
cannot_see: the prose half. About one in three prose claims survives a blind read, three rule sets failed to fix it, and the uncheckable share is an upper bound rather than a measurement.
proof: python3 docclaims.py path/to/repo
recorded: on trueline: 26 claim units, code-block claims 24 met 58.3% of checkable, prose claims 2 met 50.0%, executed as written 0
recorded_on: 2027-01-02
proof_kind: command
proof_note: static analysis only. It never executes the target's code, never installs anything and never writes to the repository.
---

A project's README says a command does a thing. Nothing runs it. The page stays right until the day it is wrong, and no test goes red when it stops being true.

`docclaims` reads a repository and grades every claim it makes about itself on four levels: **E1**, the documented thing is executed (the docs are wired into doctest, or the exact command is in CI); **E2**, an equivalent check exists elsewhere (a test exercises the same API, the version is in the CI matrix); **E3**, checkable in principle, no check found; **U**, no command could settle it at all ("production-ready", "blazing fast"). It prints every claim with its type, grade, file, line and the evidence string that justifies the grade.

Then it asks the question of seventy-one other projects: Python and TypeScript, 8,000 to 20,000 stars, a band fixed before any repository was read so the population fits inside one enumerable result set. Two of the seventy-one run their own documentation as written. The median project has a check behind 31.2% of the claims that can be checked at all, and 21 of 71 have nothing behind anything.

The part worth trusting is the part that failed. Code-block claims were audited clean, 88 of 90 across three independent blind samples. Prose claims were not: about one in three survives a blind read, and three successive rule sets failed to fix it. That bucket is labelled NOT MEASURED on the page and in the paper, and the number it would have produced is not quoted as if it were measured.

`PREREGISTRATION.md` is the design, frozen before any repository was read. `DEVIATIONS.md` is every change after that, including the two bugs that would have produced confident false findings.
