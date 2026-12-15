---
name: triaging-dependencies
description: Triages open Renovate and Dependabot pull requests for one owner among the repositories the user owns or recently worked in, judging each set of related updates once and merging or closing only what the user approves. Use when asked to go through, clean up, or decide on pending dependency update pull requests across repositories rather than in one repository.
compatibility: Requires Node.js, an authenticated gh, and a harness that runs subagents in parallel.
license: MIT
metadata:
  author: h3y6e
  version: 2026.12.2
---

# Triaging Dependencies

Each run covers one owner, a user or an organization: owners differ in rules and context, so never offer to triage all at once. Nothing on GitHub changes until the user approves rows.

## Collect

Run the collector three times, narrowing each time:

```bash
out=$(mktemp "$TMPDIR/collect.XXXXXX")
node scripts/collect.mjs [<owner> [<repo>...]] [--days 180] >| "$out"
```

`--days` bounds involvement and staleness. After a rate-limit error, wait a few minutes.

1. Without arguments, `owners` counts each owner's repositories, bot pull requests, groups, and stale repositories. Ask which owner to triage; stay inside it from here on.
2. With the owner, `repos` lists repositories with bot pull requests and `why` each is included: owned, pull requests the user authored, commented on, or was assigned, or mentioned only, as by automation. Show every row and ask which to triage; stale ones go to stale repositories.
3. With the owner and picked repository names, `groups` joins dependencies that share any open pull request, so each pull request sits in one group with its `updates` (an unparsed one has its title and a null `to`), CI, `reviewDecision`, mergeability, and head SHA.

## Owner rules

Read the owner's shared rules once: Renovate and Dependabot configuration with the presets it extends, the owner's `.github` repository, and dependency or merge conventions in `AGENTS.md` or `CONTRIBUTING`. Summarize them with their sources.

## Stale repositories

For repositories with only Dependabot pull requests and no recent commit, propose closing their pull requests and archiving the repository. Never do either yourself, even if asked mid-run; the user carries them out.

## Judge

Start one subagent per group, up to the harness's concurrency limit, and start the next as each finishes. Give each the owner rules, the group's JSON, and [the judge brief](assets/judge.md) verbatim. Subagents only read, write no files, and return their JSON as the final message.

Build the tables from their returns without re-investigating. A row missing the format or an evidence status, or from a failed subagent, is unjudged, never hold.

Show one table per verdict and one for unjudged: pull request, its updates, reason, and evidence statuses. Keep merge rows whose `reviewDecision` is `REVIEW_REQUIRED` in their own table, since they need an approval this skill never gives. Ask which rows to act on.

## Act on approval

Act only on rows the user names, after confirming the head SHA and CI still match the row. Never approve or enable auto-merge. Close with a one-line reason.

Merge with `--match-head-commit`, using the method the repository's recent default-branch commits show (two parents for merge commits, one for squash) among the methods it allows. Merge one pull request at a time per repository: after a merge, the others show mergeable `UNKNOWN` until GitHub recomputes it, so wait, then recheck head and CI.

Do not write fixes: list needs-fix rows as later work with the change required.

Finish with what was merged, closed, held, left for fixing, and left unjudged, and any failed action with its error.
