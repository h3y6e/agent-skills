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

Each run covers one owner (user or organization): owners differ in rules and context, so never offer to triage all at once. Nothing on GitHub changes until the user approves rows. Link every repository and pull request shown, `[repo#123](url)`, so the user can open it.

## Collect

Run the collector three times, narrowing:

```bash
out=$(mktemp "$TMPDIR/collect.XXXXXX")
node scripts/collect.mjs [<owner> [<repo>...]] [--days 180] >| "$out"
```

`--days` bounds involvement and staleness. After rate-limit errors, wait minutes.

1. Without arguments, `owners` gives per-owner counts. Ask which owner to triage; stay inside it.
2. With the owner, `repos` lists repositories with `why` each is included; mentioned only often means automation. Show every row and ask which to triage; stale ones go to stale repositories.
3. With the owner and picked repository names, `groups` joins dependencies that share any open pull request, so each pull request sits in exactly one group, with `otherOpenPRs` from those repositories.

## Owner rules

Read the owner's shared rules once (Renovate and Dependabot configuration with presets, the `.github` repository, `AGENTS.md` or `CONTRIBUTING`) and summarize them with sources. Add acceptance criteria the user's own open update pull requests state, such as verifiable release provenance or no new advisories, so they apply everywhere.

## Stale repositories

For `stale` repositories, propose archiving them and closing their pull requests. Never do either, even if asked.

## Judge

Run one subagent per group up to the harness's concurrency limit, starting more as slots free. Give each the owner rules, the group's JSON, and [the judge brief](assets/judge.md) verbatim. Subagents only read, write no files, and return their JSON as the final message.

Build tables from returns without re-investigating. A malformed row, one missing an evidence status, or one from a failed subagent is unjudged, never hold.

Show a table per verdict and for unjudged: pull request, updates, reason, evidence. Put merge rows needing review (`REVIEW_REQUIRED`) apart: this skill never approves. Group hold rows by `waitsOn`: under `carries`, "merging X clears these"; under `skips`, "decide whether to accept". Ask which rows to act on.

## Act on approval

Act only on rows the user names, after confirming the pull request is open and its head SHA and CI match the row. Right before each merge, read the repository's open pull requests by people: if one lists this pull request as skipped, stop and report it instead, even for an approved row. Never approve or enable auto-merge. Close with a one-line reason.

Merge with `--match-head-commit`, using the allowed method recently merged bot pull requests used (people may merge differently): a merge commit has two parents, a squash one. When mixed or absent, ask the user for that repository. Default-branch history misleads: merged-in commits have one parent. Merge one pull request per repository at a time; after a merge, wait until the others' mergeable leaves `UNKNOWN`, then recheck.

List needs-fix rows as later work; write no fixes.

Finish with merged, closed, held, needs-fix, and unjudged rows, and failed actions with errors.
