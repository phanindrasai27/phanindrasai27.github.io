---
name: basis
slug: basis
order: 1
selected: true
lang: Python
status: a standard, 113 tests
year: 2026
claim: One record for one claim: what it rests on, what it covered, and what it cannot see.
cannot_see: it measures nothing by itself. A claim is only as good as the check that wrote it.
---
A green result is a claim, and a claim can be true of what was measured while saying something wider. `basis` is the smallest thing that stops that: one JSON file per claim, carrying a coverage number, a blind spot and a falsifier, plus a reader that answers a set of them with `holds`, `refuted` or `incomplete`.

It is a standard, not a monorepo. Tools keep their own code, their own tests and their own release. They write a claim set, and one reader answers across all of them.
