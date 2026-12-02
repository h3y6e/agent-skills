---
description: Apply after completing a task, before declaring done. Verify against the real artifact (run the feature, read the actual value, inspect the diff), not a proxy, self-report, or 'it compiles.'
disable-model-invocation: true
metadata:
    github-path: pstack/skills/principle-prove-it-works
    github-ref: refs/heads/main
    github-repo: https://github.com/cursor/plugins
    github-repo-id: "1140229822"
    github-tree-sha: 71f6ab944f3fc9d5bb9b1b261edfa80ded54b96c
name: principle-prove-it-works
---
# Prove It Works

Verify every output by checking the real thing directly: run the feature, read the actual value, inspect the diff. Proxies (file mtimes, self-reports, cached output, "it compiles") do not count. When a check fails, suspect the observation method before the system.

Script the check when you can. A deterministic script that reruns the comparison beats a one-time look. Keep its output where the human can see it, and commit it only when the trail must be auditable later.
