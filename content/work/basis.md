---
name: basis
slug: basis
order: 1
selected: false
lang: Python
status: a standard
year: 2026
claim: One JSON file per claim: what was checked, what was missed, what would prove it wrong.
cannot_see: whether the check was any good. It records a claim and measures nothing.
---
A green result is a claim, and a claim can be true of what was measured while saying something wider. `basis` is the smallest thing that stops that: one JSON file per claim, carrying a coverage number, a blind spot and a falsifier, plus a reader that answers a set of them with `holds`, `refuted` or `incomplete`.

It is a standard, not a monorepo. Tools keep their own code, their own tests and their own release. They write a claim set, and one reader answers across all of them.
