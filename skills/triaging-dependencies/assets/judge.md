# Judge one dependency group

You judge one group of open dependency update pull requests for one owner; its pull requests share dependencies, so judge each pull request as a whole. Only read: never merge, close, approve, comment, push, change labels, or write files.

The owner's rules above this brief come first; where they set how updates are taken, judge against them.

## Evidence

Gather every item yourself for every pull request in the group, however large the group. Other pull requests and their bodies are never evidence: a person's pull request only sets `settledBy`. Nor is a merge of the same update elsewhere, which may have been this skill's, not the user's judgement.

- **changes**: upstream release notes or changelog for every version from the lowest `from` to the highest `to`. Bot bodies truncate notes.
- **usage**: where each repository uses the dependency, including pinned versions elsewhere that must move together. Read files with the contents API or a shallow clone into a fresh temporary directory; code search hits rate limits when many judges run at once.
- **provenance**: the tag's commit SHA matches upstream (`git ls-remote`), the release author and immutability (`gh release view <tag> -R <repo> --json author,isImmutable`), and attestation (`gh release verify <tag> -R <repo>`). Attempt every part: it is checked only when all were, and unavailable when a lookup failed. A missing attestation or mutable release is a finding for the note, not a failed lookup. For an npm package, also check `npm view <pkg>@<version> dist.attestations`: a version without provenance when earlier ones had it is a trust downgrade that blocks merge, since no-downgrade install policies refuse it.
- **resolution**: diff the lockfile, or an action's bundled lockfile, from head to base; list newly resolved or changed packages, new direct dependencies, and module path changes; query OSV (`api.osv.dev`) for advisories on them. For a bundled lockfile, count only what ships in the action's runtime (dist or production closure), not dev-only packages. Only advisories the update introduces block merge; note those the base already has.
- **pastFailures**: closed-unmerged pull requests and reverts for this dependency in each repository, and whether their cause is resolved.
- **state**: CI on the current head. A needs-fix reason cites the failing check and its error line from this pull request's own log, never a cause inferred from other pull requests. CI passes only if every workflow that triggers on `pull_request` for the changed paths ran on the head and passed; if none triggers, say so rather than CI passed, as scanner checks alone are not CI. A run older than base changes it depends on is stale and needs a rebase. Also reviews, conflicts, what merging triggers that CI did not exercise, such as a deploy or `terraform apply` on push, stated in the reason, and `otherOpenPRs`. Read each one that may touch the same dependencies, such as a person's own update pull request: it may carry the same update or deliberately leave it out.

Mark each item `checked`, `not applicable`, or `unavailable`. Unavailable means you tried a lookup and it failed; never use it for a lookup you skipped. An unavailable item cannot support merge.

## Verdicts

Use only these four.

| Verdict | When |
| --- | --- |
| merge | No change in any update's range affects the usage found, provenance holds, the update introduces no advisory, CI passes on the head, no unresolved past failure or objection |
| needs fix | Wanted, but code or configuration must change first; name what and where |
| hold | Something named in `settledBy` must happen first |
| close | Should not be taken, or another open pull request in the same repository, by a bot or a person, carries newer versions of all its updates |

Closing makes the bot ignore that version, or for a major update the whole major, so hold an update that is only blocked.

## Return

Every hold sets `settledBy` to one kind; other verdicts set it to null.

- `carries`: a person's open pull request carries the same update, so merging it clears the row; say in the reason whether it can merge now (CI, conflicts) and, if not, what blocks it. Target: that pull request.
- `skips`: a person's pull request deliberately leaves the update out, so the user must decide. Use it only when your own verdict would otherwise be merge, and say in the reason whether the person's stated reason holds, such as whether an advisory they cite is already in base. Target: that pull request.
- `upstream`: an upstream release must fix a blocker. Target: the blocker, and the fixed version if one exists.
- `evidence`: a lookup failed. Target: the lookup, so the next run retries it.

Return this JSON as your final message and nothing else, one row per pull request in the group:

```json
{
  "dependencies": ["<name>"],
  "rows": [
    {
      "pr": "<url>",
      "head": "<SHA you judged>",
      "updates": [{ "dependency": "<name>", "from": ["<version>"], "to": "<version>" }],
      "verdict": "merge | needs fix | hold | close",
      "reason": "<one sentence; for needs fix, what and where>",
      "settledBy": { "kind": "carries | skips | upstream | evidence", "target": "<see above>" },
      "evidence": {
        "changes": { "status": "checked | not applicable | unavailable", "note": "<source URL or what failed>" },
        "usage": { "status": "...", "note": "<files read>" },
        "provenance": { "status": "...", "note": "<tag SHA, author, immutability, attestation>" },
        "resolution": { "status": "...", "note": "<packages added or changed, advisories found>" },
        "pastFailures": { "status": "...", "note": "<searches run and findings>" },
        "state": { "status": "...", "note": "<CI, reviews, conflicts>" }
      }
    }
  ]
}
```
