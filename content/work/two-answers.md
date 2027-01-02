---
name: two-answers
slug: two-answers
order: 7
selected: false
lang: Python
status: 706 answers
year: 2026
claim: Tests whether an answer checker accepts correct answers and rejects bad ones.
cannot_see_quote: The wrong side is a candidate pool, not a wrong side.
limit_src: README.md
cannot_see: truth. “Wrong” means downvoted, and a second labelling pass by a model marked 65% of those correct.
---
A corpus of 706 answers to 300 real questions, with two or three answers by different people for each, so a checker can be measured on the question that matters rather than on agreement with one reference.

On this corpus a keyless checker catches 70.1% of the downvoted answers and rejects half the correct ones. That is what a keyless check does on answers it did not write, and it is the number the corpus exists to produce.
