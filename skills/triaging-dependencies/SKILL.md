---
name: triaging-dependencies
description: Triages open Renovate and Dependabot pull requests for one owner among the repositories the user owns or recently worked in, judging each dependency once and merging or closing only what the user approves. Use when asked to go through, clean up, or decide on pending dependency update pull requests across repositories rather than in one repository.
compatibility: Requires Node.js, an authenticated gh, and a harness that runs subagents in parallel.
license: MIT
metadata:
  author: h3y6e
  version: 2026.12.2
---

# Triaging Dependencies

Each run covers one owner, a user or an organization. Owners differ in rules and context, so mixing them invites wrong actions; never offer to triage every owner at once. Nothing on GitHub changes until the user approves rows.

## Collect

Run the collector three times, narrowing each time:

```bash
out=$(mktemp "$TMPDIR/collect.XXXXXX")
node scripts/collect.mjs [<owner> [<repo>...]] [--days 180] >| "$out"
```

`--days` bounds the involvement search and the staleness cutoff. After a rate-limit error, wait a few minutes before rerunning.

1. Without arguments, `owners` gives each owner's counts of repositories with open bot pull requests, those pull requests, dependency groups, and stale repositories. Show one row per owner and ask which owner to triage; work only inside it from here on.
2. With the owner, `repos` lists its repositories with open bot pull requests: `prs`, `lastCommit`, `stale`, and `why` it is included: owned, pull requests the user authored, commented on, or was assigned in the period, or mentioned only, as by automation. Show every row and ask which repositories to triage; offer stale ones under stale repositories instead.
3. With the owner and the picked repository names, `groups` has one group per dependency, largest first, with each pull request's `from` versions, `to`, CI, review, mergeability, and head SHA. A multi-update pull request appears in each of its groups; an unparsed one is grouped by title with a null `to`.

## Owner rules

Read the owner's shared rules once: Renovate and Dependabot configuration with the presets it extends, the owner's `.github` repository, and dependency or merge conventions in `AGENTS.md` or `CONTRIBUTING`. Summarize them with their sources.

## Stale repositories

A stale repository has only Dependabot pull requests open and no default-branch commit since the cutoff. List them with their last commit date and propose closing their pull requests and archiving the repository. Never do either yourself, even if asked mid-run; the user carries them out.

## Judge

Start one subagent per group, all in parallel. Give each the owner rules, the group's JSON, and [the judge brief](assets/judge.md) verbatim. Subagents only read.

Build the tables from their returns without re-investigating. A row is judged only when it matches the return format and every evidence item has a status; otherwise, or when its subagent fails, the row is unjudged — never hold.

Show one table per verdict and one for unjudged: dependency, pull request with `from` → `to`, reason, and evidence statuses. Ask which rows to act on.

## Act on approval

Act only on rows the user names. Before each action, confirm the head SHA and CI still match the row, or judge the group again. Merge with a method the repository allows and `--match-head-commit`; never approve or enable auto-merge. Close with a one-line reason.

Do not write fixes: list each needs-fix row as separate later work with the repository, pull request, and change required.

Finish with what was merged, closed, held, left for fixing, and left unjudged, and any failed action with its error.
