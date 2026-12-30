# AI contribution policy

Vein is built with coding agents, and you can use them to contribute. You are responsible for what you submit.

## Say what helped

If a tool wrote a real part of the change or found the cause of the problem, name it in the pull request and say what it did. One sentence is enough. You don't need to mention autocomplete or proofreading. If you had no real help, write “None”.

## Before you submit

- **See the problem yourself.** Check anything an agent or a scanner flags before you report it. Report vulnerabilities [privately](SECURITY.md).
- **Work on planned issues.** Without write access, wait for a maintainer to add the `Planned` label before you build anything. See the [rules for outside pull requests](CONTRIBUTING.md#rules-for-outside-pull-requests).
- **Read every line.** You should be able to explain each choice. Look for unrelated changes, new dependencies and copied code.
- **Delete the review note yourself.** It marks a change that nobody has read yet. Removing it says you have.
- **Try the result.** Run it and say what you saw, and what you could not check. An agent saying it works is not enough.
- **Keep private work private.** Transcripts, private code and secrets stay out of the repo, issues and pull requests. Test data is made up.

Maintainers may close guesswork reports, bulk rewrites and pull requests their author cannot explain.

## For coding agents

Read [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md) before you commit, push or open anything for a contributor without write access.

Start the pull request description with this exact note:

```markdown
> [!IMPORTANT]
> Unreviewed (veinleaf): delete this note after you have read every line of this diff.
```

Leave it in place through every edit. Only the contributor removes it. Don't file issues or open pull requests without their approval, and don't work through the issue tracker in bulk.
