---
description: Review docs/prose for Writing Guidelines compliance. Use when asked to "review my docs", "check writing style", "audit prose", "review docs voice and tone", or "check this page against the writing handbook".
metadata:
    argument-hint: <file-or-pattern>
    author: vercel
    github-path: skills/writing-guidelines
    github-ref: refs/tags/agent-skills-5a37a6329fbad3666c3207392a6a7c0110e92efb
    github-repo: https://github.com/vercel-labs/agent-skills
    github-repo-id: "1112540808"
    github-tree-sha: 17d954cadfb8dec50bf0c707c9e7634be9ae9fe8
    version: 1.0.0
name: writing-guidelines
---
# Writing Guidelines

Review files for compliance with Writing Guidelines.

## How It Works

1. Fetch the latest guidelines from the source URL below
2. Read the specified files (or prompt user for files/pattern)
3. Check against all rules in the fetched guidelines
4. Output findings in the terse `file:line` format

## Guidelines Source

Fetch fresh guidelines before each review:

```
https://raw.githubusercontent.com/vercel-labs/writing-guidelines/main/command.md
```

Use WebFetch to retrieve the latest rules. The fetched content contains all the rules and output format instructions.

## Usage

When a user provides a file or pattern argument:
1. Fetch guidelines from the source URL above
2. Read the specified files
3. Apply all rules from the fetched guidelines
4. Output findings using the format specified in the guidelines

If no files specified, ask the user which files to review.
