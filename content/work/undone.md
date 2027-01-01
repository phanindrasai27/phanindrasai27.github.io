---
name: undone
slug: undone
proof: python3 corpus/verify.py
proof_kind: command
proof_note: from the repository root: checks the corpus against its own manifest
order: 4
selected: true
selected_order: 3
lang: Python
status: 11 Python repositories
year: 2026
claim: 68 code changes that were merged then reverted, plus 54 controls, to test review tools.
cannot_see: reverts that don’t name the commit they undo. Python only.
---
68 reverted changes and 54 controls from 11 Python repositories. Every fixture is a commit that passed review, passed CI, landed on the default branch, and was later reverted by a commit whose body names it. The project’s own history states the verdict, so the ground truth is a fact in git rather than an opinion about what bad code looks like.

Point a linter, a review agent or a grader at it, then count both sides: would it have stopped the change, and would it have stayed quiet on the controls?
