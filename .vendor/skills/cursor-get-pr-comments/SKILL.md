---
description: Fetch and summarize review comments from the active pull request
metadata:
    github-path: cursor-team-kit/skills/get-pr-comments
    github-ref: refs/heads/main
    github-repo: https://github.com/cursor/plugins
    github-repo-id: "1140229822"
    github-tree-sha: 5664b99671eeabafef1159cdb663cb162ace770d
name: get-pr-comments
---
# Get PR comments

## Trigger

Need a concise, actionable summary of feedback on the active pull request.

## Workflow

1. Resolve the active PR for the current branch.
2. Fetch review comments and discussion comments.
3. Group feedback by severity and actionability.
4. Return a concise action list.

## Output

- Grouped feedback summary
- Action list ordered by priority
- Open questions that still need clarification
