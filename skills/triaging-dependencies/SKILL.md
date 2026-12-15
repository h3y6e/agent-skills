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

Each run covers one owner (user or organization): owners differ in rules and context, so never offer to triage all at once. Nothing on GitHub changes until the user approves rows. Show every repository and pull request as a link, `[repo#123](url)`, so the user can open it.

## Collect

Run the collector three times, narrowing each time:

```bash
out=$(mktemp "$TMPDIR/collect.XXXXXX")
node scripts/collect.mjs [<owner> [<repo>...]] [--days 180] >| "$out"
```

`--days` bounds involvement and staleness. After a rate-limit error, wait minutes.

1. Without arguments, `owners` counts each owner's repositories, bot pull requests, groups, and stale repositories. Ask which owner to triage; stay inside it from here on.
2. With the owner, `repos` lists repositories with bot pull requests and `why` each is included: owned, authored, commented, assigned, or mentioned only, as by automation. Show every row and ask which to triage; stale ones go to stale repositories.
3. With the owner and picked repository names, `groups` joins dependencies that share any open pull request, so each pull request sits in one group with its `updates` (unparsed: title and null `to`), CI, `reviewDecision`, mergeability, and head SHA, plus `otherOpenPRs` in those repositories.

## Owner rules

Read the owner's shared rules once (Renovate and Dependabot configuration with presets, the `.github` repository, `AGENTS.md` or `CONTRIBUTING`) and summarize them with sources.

## Stale repositories

For repositories with only Dependabot pull requests and no recent commit, propose archiving them and closing their pull requests. Never do either, even if asked.

## Judge

Run one subagent per group up to the harness's concurrency limit, starting more as slots free. Give each the owner rules, the group's JSON, and [the judge brief](assets/judge.md) verbatim. Subagents only read, write no files, and return their JSON as the final message.

Build tables from returns without re-investigating. A row missing the format or an evidence status, or from a failed subagent, is unjudged, never hold.

Show a table per verdict and for unjudged: pull request, updates, reason, evidence. Put merge rows with `reviewDecision` `REVIEW_REQUIRED` apart: they need an approval this skill never gives. Group hold rows by `waitsOn`: under `carries`, "merging X clears these"; under `skips`, "decide whether to accept". Ask which rows to act on.

## Act on approval

Act only on rows the user names, after confirming the pull request is open and its head SHA and CI match the row. Never approve or enable auto-merge. Close with a one-line reason.

Merge with `--match-head-commit`, using the allowed method recently merged bot pull requests used, since people may merge theirs differently: a merge commit has two parents, a squash one. When they are mixed or absent, ask the user for that repository. Default-branch history misleads: merged-in commits have one parent. Merge one pull request per repository at a time; after a merge, wait until the others' mergeable leaves `UNKNOWN`, then recheck.

List needs-fix rows as later work with the change required; write no fixes.

Finish with merged, closed, held, needs-fix, and unjudged rows, and failed actions with errors.
