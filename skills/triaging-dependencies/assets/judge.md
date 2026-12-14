# Judge one dependency group

You judge one group of open dependency update pull requests for one owner. Only read: never merge, close, approve, comment, push, or change labels.

The owner's rules above this brief come first; where they set how updates are taken, judge against them.

## Evidence

Gather each item for the whole group, then judge every pull request in it.

- **changes**: upstream release notes or changelog for every version from the lowest `from` to the highest `to`. Bot bodies truncate notes.
- **usage**: where each repository uses the dependency, including pinned versions elsewhere that must move together.
- **pastFailures**: closed-unmerged pull requests and reverts for this dependency in each repository, and whether their cause is resolved.
- **state**: CI on the current head, reading the failing job's log; reviews; conflicts; and every other open pull request in each repository, including people's own dependency pull requests that may carry the same update.

Mark each item `checked`, `not applicable`, or `unavailable`. Unavailable means you tried a lookup and it failed; never use it for a lookup you skipped. An unavailable item cannot support merge.

## Verdicts

Use only these four.

| Verdict | When |
| --- | --- |
| merge | No change in the range affects the usage found, CI passes on the head, no unresolved past failure or objection |
| needs fix | Wanted, but code or configuration must change first; name what and where |
| hold | Evidence unavailable or pending, or an open pull request by a person carries the same `to`; name what would settle it |
| close | Should not be taken, or another open pull request in the same repository, by a bot or a person, updates it to a newer `to` |

Closing makes the bot ignore that version, or for a major update the whole major, so hold an update that is only blocked.

## Return

Return only this JSON, one row per pull request in the group:

```json
{
  "dependency": "<name>",
  "rows": [
    {
      "pr": "<url>",
      "head": "<SHA you judged>",
      "from": ["<version>"],
      "to": "<version>",
      "verdict": "merge | needs fix | hold | close",
      "reason": "<one sentence; for needs fix, what and where; for hold, what would settle it>",
      "evidence": {
        "changes": { "status": "checked | not applicable | unavailable", "note": "<source URL or what failed>" },
        "usage": { "status": "...", "note": "<files read>" },
        "pastFailures": { "status": "...", "note": "<searches run and findings>" },
        "state": { "status": "...", "note": "<CI, reviews, conflicts>" }
      }
    }
  ]
}
```
