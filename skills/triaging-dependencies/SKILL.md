---
name: triaging-dependencies
description: Triages open Renovate and Dependabot pull requests across every repository the user owns or recently worked in, judging each dependency update once and merging or closing only what the user approves. Use when asked to go through, clean up, or decide on pending dependency update pull requests across repositories rather than in one repository.
compatibility: Requires Node.js and an authenticated gh.
license: MIT
metadata:
  author: h3y6e
  version: 2026.12.2
---

# Triaging Dependencies

Nothing on GitHub changes until the user approves rows of the table.

## Collect

```bash
node scripts/collect.mjs [days]
```

`days` (default 180) bounds the involvement search and the staleness cutoff. Search is paced to its rate limit; after a rate-limit error, wait a few minutes before rerunning. The JSON holds:

- `groups`: one per dependency, largest first, listing each open bot pull request updating it with its `from` versions, `to`, CI rollup, review decision, mergeability, and head SHA. A multi-update pull request appears in each of its groups; an unparsed one is grouped by title with a null `to`.
- `stale`: repositories whose open pull requests are all from Dependabot and whose default branch has no commit since the cutoff.

Report the repository, pull request, group, and stale counts first.

## Stale repositories

List them with their last commit date and propose closing their pull requests and archiving the repository. Never do either yourself, even if asked mid-run; the user carries them out.

## Judge in batches

Take the next 3 groups in order. Finish each batch — tables, approval, actions — before starting the next, and stop when the user says so.

For each group, gather evidence once, marking each item checked, not applicable, or unavailable. Unavailable means a lookup was tried and failed; a skipped lookup leaves the group unjudged. An unavailable item cannot support merge.

- **Changes**: upstream release notes or changelog for every version from the lowest `from` to the highest `to`. Bot bodies truncate notes.
- **Usage**: where each repository uses the dependency, including pinned versions elsewhere that must move together.
- **Past failures**: closed-unmerged pull requests and reverts for this dependency in each repository, and whether their cause is resolved.
- **State**: CI on the current head, reading the failing job's log; reviews; conflicts.

Give one of these four verdicts per group; split a pull request into its own row when its evidence differs.

| Verdict | When |
| --- | --- |
| merge | No change in the range affects the usage found, CI passes on the head, no unresolved past failure or objection |
| needs fix | Wanted, but code or configuration must change first; name what and where |
| hold | Evidence unavailable or pending; name what would settle it |
| close | Should not be taken, or another open pull request in the same repository updates it to a newer `to` |

Closing makes the bot ignore that version, or for a major update the whole major, so hold an update that is only blocked.

Show one table per verdict: dependency, each pull request with its `from` → `to`, reason, evidence. Ask which rows to act on.

## Act on approval

Act only on rows the user names. Before each action, confirm the head SHA and CI still match what you judged, or re-judge the row. Merge with a method the repository allows and `--match-head-commit`; never approve or enable auto-merge. Close with a one-line reason.

Do not write fixes: list each needs-fix row as separate later work with the repository, pull request, and change required.

Finish with what was merged, closed, held, and left for fixing, failed actions with their errors, and the count of groups not yet judged, reported as unjudged, never as hold.
