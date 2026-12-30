# The goal loop without the tools

Keep a short table in your replies: round, pass or fail, summary.

After each verdict, stop at the first rule that holds:

1. It passed.
2. 5 rounds are used.
3. Neither this reply nor the one before held a clear verdict.
4. This failure and the one before share 60% or more of the words of the longer reason (summary and consequences), leaving out very common words.

There is no token limit by hand: nothing tells you what a round cost.

Otherwise the next review is round N+1:

| From review | Change |
| --- | --- |
| 3 | stronger reviewer |
| 4 | stronger coder as well |
| 5 | rethink the approach as well |

A vague goal (under 8 words, naming no file, code name or number): look in the repo, outside vendored and ignored folders, for a `goal`, `goals`, `acceptance` or `acceptance-criteria` file and give it to the reviewer. If there is none, ask the user what done means.
