---
name: undone
slug: undone
proof: python3 corpus/verify.py
recorded: no clones for 11 of 11 repositories, so nothing can be verified. Clone them first: python3 corpus/build.py --from-manifest. The rules that need no clone still run: 122 fixtures linted, 0 problems.
recorded_exit: 2
recorded_on: 2027-01-01
limit_src: README.md
proof_kind: command
proof_note: from the repository root, with nothing installed: it needs the eleven upstream repositories cloned first, and without them it lints every fixture and says what it cannot check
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

## Recorded

Run on 1 January 2027 from a clean clone at `4e51934`. This is the whole output, including the part where it says what it cannot do.

```console
no clones for 11 of 11 repositories, so nothing can be verified:
  EleutherAI/lm-evaluation-harness
  confident-ai/deepeval
  encode/httpx
  jlowin/fastmcp
  modelcontextprotocol/python-sdk
  openai/evals
  ... and 5 more

Clone them first:  python3 corpus/build.py --from-manifest
(or see 'Getting the clones' in the README). The fixtures are correct; this check
needs the repositories to re-derive them. The rules that need no clone still run:
122 fixtures linted, 0 problems
```

exit 2. It verified nothing: the eleven repositories it re-derives every fixture from are not in this repository, and it says so before it lints anything. Cloning them is `python3 corpus/build.py --from-manifest`, which downloads about a gigabyte of other people's history.
