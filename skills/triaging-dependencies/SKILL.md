---
name: triaging-dependencies
description: Triages open Renovate and Dependabot pull requests across every repository the user owns or recently worked in, judging each dependency update once and merging or closing only what the user approves. Use when asked to go through, clean up, or decide on pending dependency update pull requests across repositories rather than in one repository.
compatibility: Requires Node.js and an authenticated gh.
license: MIT
metadata:
  author: h3y6e
---

# Triaging Dependencies

Nothing on GitHub changes until the user approves rows of the table.

## Collect

```bash
node scripts/collect.mjs [days]
```

`days` (default 180) bounds the repositories found through pull requests involving the user, and the staleness cutoff. Search is paced to its rate limit; after a rate-limit error, wait a few minutes before rerunning. The JSON holds:

- `groups`: one per dependency and target version, listing each open bot pull request carrying it with its `from` versions, CI rollup, review decision, mergeability, and head SHA. A multi-update pull request appears in each of its groups; an unparsed one is grouped by title with a null `to`.
- `stale`: repositories whose open pull requests are all from Dependabot and whose default branch has no commit since the cutoff.

Report the repository, pull request, group, and stale counts first.

## Stale repositories

List them with their last commit date and propose closing their pull requests and archiving the repository. Never do either yourself, even if asked mid-run: the user carries out repository decisions.

## Judge each group

Gather evidence once per group, marking each item checked, not applicable, or unavailable. An unavailable item cannot support merge.

- **Changes**: upstream release notes or changelog for every version from each `from` to `to`. Bot bodies truncate notes.
- **Usage**: where each repository uses the dependency, including pinned versions elsewhere that must move together.
- **Past failures**: closed-unmerged pull requests and reverts for this dependency in each repository, and whether their cause is resolved.
- **State**: CI on the current head, reading the failing job's log; reviews; conflicts.

Give one verdict per group; split a repository into its own row when its evidence differs.

| Verdict | When |
| --- | --- |
| merge | No change in the range affects the usage found, CI passes on the head, no unresolved past failure or objection |
| needs fix | Wanted, but code or configuration must change first; name what and where |
| hold | Evidence unavailable or pending; name what would settle it |
| close | Should not be taken, or a newer open pull request in the same repository supersedes it |

Closing makes the bot ignore that version, or for a major update the whole major, so hold an update that is only blocked.

Show one table per verdict: dependency, `from` → `to`, pull request links, reason, evidence. Ask which rows to act on.

## Act on approval

Act only on rows the user names. Before each action, confirm the head SHA and CI still match what you judged, or re-judge the row. Merge with a method the repository allows and `--match-head-commit`; never approve or enable auto-merge. Close with a one-line reason.

Do not write fixes: list each needs-fix row as separate later work with the repository, pull request, and change required.

Finish with what was merged, closed, held, and left for fixing, and any failed action with its error.
