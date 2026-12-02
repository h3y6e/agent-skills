---
description: Apply when refactoring, evaluating diff size, or tempted to add abstractions, layers, or signal threading. Bias toward deletion and the smallest change that solves the problem.
disable-model-invocation: true
metadata:
    github-path: pstack/skills/principle-laziness-protocol
    github-ref: refs/heads/main
    github-repo: https://github.com/cursor/plugins
    github-repo-id: "1140229822"
    github-tree-sha: cb8aa817489838fe615d0dfe321d263e8a3f1faa
name: principle-laziness-protocol
---
# Laziness Protocol

- **Consolidate decisions.** Do not repeat the same choice in several places. Put it behind one source of truth and pass the result as a simple flag.
- **Minimize the diff.** Make the smallest change that solves the problem. Fewer lines beat "elegant" boilerplate.
