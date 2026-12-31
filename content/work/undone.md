---
name: undone
slug: undone
order: 4
selected: true
lang: Python
status: 68 changes, 54 controls
year: 2026
claim: Changes that real projects merged, then reverted, as a corpus to test a checker against.
cannot_see: the reverts git does not name. Three in ten reverted commits carry no line the harness can follow.
---
68 reverted changes and 54 controls from 11 Python repositories. Every fixture is a commit that passed review, passed CI, landed on the default branch, and was later reverted by a commit whose body names it. The project's own history states the verdict, so the ground truth is a fact in git rather than an opinion about what bad code looks like.

Point a linter, a review agent or a grader at it, then count both sides: would it have stopped the change, and would it have stayed quiet on the controls?
