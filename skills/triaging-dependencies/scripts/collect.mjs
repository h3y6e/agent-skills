import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";

const { values, positionals: [ownerName, ...picked] } = parseArgs({
  allowPositionals: true,
  options: { days: { type: "string", default: "180" } },
});
const since = new Date(Date.now() - Number(values.days) * 86400000)
  .toISOString().slice(0, 10);
const BOT = /renovate|dependabot/;

const gh = (...args) =>
  execFileSync("gh", args, { encoding: "utf8", maxBuffer: 1 << 30 });
const graphql = (query) =>
  JSON.parse(gh("api", "graphql", "-f", `query=${query}`)).data;
const ownerOf = (repo) => repo.split("/")[0];
const print = (value) => console.log(JSON.stringify(value, null, 2));

const login = gh("api", "user", "--jq", ".login").trim();

const discover = (scope) => {
  const owned = gh(
    "api",
    "--paginate",
    "user/repos?affiliation=owner&per_page=100",
    "--jq",
    ".[] | select(.archived | not) | .full_name",
  ).split("\n").filter((r) => r && (!scope || ownerOf(r) === scope));
  const involved = [];
  while (scope !== login) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2100);
    const exclude = involved.map((r) => `-repo:${r}`).join(" ");
    const { total_count, items } = JSON.parse(gh(
      "api",
      "-X",
      "GET",
      "search/issues",
      "-f",
      `q=involves:${login} type:pr archived:false ${
        scope ? `user:${scope}` : `-user:${login}`
      } updated:>=${since} ${exclude}`,
      "-f",
      "per_page=100",
    ));
    if (total_count === 0) break;
    involved.push(
      ...new Set(
        items.map((i) =>
          i.repository_url.replace("https://api.github.com/repos/", "")
        ),
      ),
    );
  }
  return { owned, repos: [...new Set([...owned, ...involved])].sort() };
};

const fetchRepos = (repos) => {
  const fetched = [];
  for (let i = 0; i < repos.length; i += 25) {
    const data = graphql(
      "{" + repos.slice(i, i + 25).map((r, j) => {
        const [owner, name] = r.split("/");
        return `r${j}: repository(owner: "${owner}", name: "${name}") {
      nameWithOwner
      defaultBranchRef { target { ... on Commit { committedDate } } }
      pullRequests(states: OPEN, first: 100) {
        pageInfo { hasNextPage }
        nodes { id number title headRefName author { login } }
      }
    }`;
      }).join("\n") + "}",
    );
    fetched.push(...Object.values(data));
  }
  return fetched.flatMap((repo) => {
    if (repo.pullRequests.pageInfo.hasNextPage) {
      throw new Error(`${repo.nameWithOwner} has more than 100 open PRs`);
    }
    const all = repo.pullRequests.nodes;
    const bots = all.filter((pr) => BOT.test(pr.author?.login ?? ""));
    if (bots.length === 0) return [];
    const lastCommit = repo.defaultBranchRef.target.committedDate;
    return [{
      repo: repo.nameWithOwner,
      lastCommit,
      bots,
      others: all.filter((pr) => !bots.includes(pr)).map((pr) => ({
        number: pr.number,
        title: pr.title,
        author: pr.author?.login,
        head: pr.headRefName,
      })),
      stale: bots.length === all.length &&
        bots.every((pr) => pr.author.login.includes("dependabot")) &&
        lastCommit < since,
    }];
  });
};

const UPDATE_PATTERNS = [
  /^\|[^\S\n]*\[?([^\]|(\n]*[^\]|(\s])\]?(?:\([^)\n]*\))?[^|\n]*\|(?:[^|\n]*\|)*?[^|`\n]*(?:`([^`\n]+)`)?[^\S\n]*→[^\S\n]*`([^`\n]+)`/gm,
  /^\|[^\S\n]*\[?([^\]|(\n]*[^\]|(\s])\]?(?:\([^)\n]*\))?[^\S\n]*\|[^\S\n]*`([^`\n]+)`[^\S\n]*\|[^\S\n]*`([^`\n]+)`[^\S\n]*\|$/gm,
  /^Updates `([^`]+)`(?: from (\S+))? to (\S+)$/gm,
  /^Bumps \[?([^\]\s]+)\]?(?:\([^)]*\))? from `?([^`\s]+)`? to `?([^`\s]+?)`?\.?$/gm,
];

const version = (v) => v.replace(/^v(?=\d)/, "");

const parse = (body) => {
  const updates = new Map();
  for (const pattern of UPDATE_PATTERNS) {
    for (const [, dependency, from, to] of body.matchAll(pattern)) {
      const key = `${dependency}\0${version(to)}`;
      const froms = new Set(updates.get(key)?.from);
      if (from) froms.add(version(from));
      updates.set(key, { dependency, from: [...froms], to: version(to) });
    }
  }
  return [...updates.values()];
};

const group = (repos) => {
  const ids = repos.flatMap((r) => r.bots.map((pr) => pr.id));
  const details = new Map();
  for (let i = 0; i < ids.length; i += 20) {
    const { nodes } = graphql(
      `{ nodes(ids: ${JSON.stringify(ids.slice(i, i + 20))}) {
      ... on PullRequest {
        id number title url body createdAt updatedAt mergeable reviewDecision headRefOid
        commits(last: 1) { nodes { commit { statusCheckRollup { state } } } }
      }
    } }`,
    );
    for (const pr of nodes) details.set(pr.id, pr);
  }
  const prs = repos.flatMap(({ repo, bots }) =>
    bots.map((bot) => {
      const pr = details.get(bot.id);
      const updates = parse(pr.body);
      return {
        repo,
        number: pr.number,
        url: pr.url,
        title: pr.title,
        author: bot.author.login,
        createdAt: pr.createdAt,
        updatedAt: pr.updatedAt,
        head: pr.headRefOid,
        ci: pr.commits.nodes[0].commit.statusCheckRollup?.state ?? "NONE",
        reviewDecision: pr.reviewDecision ?? "NONE",
        mergeable: pr.mergeable,
        updates: updates.length
          ? updates
          : [{ dependency: pr.title, from: [], to: null }],
      };
    })
  );
  const parent = new Map();
  const root = (d) => {
    if (!parent.has(d)) parent.set(d, d);
    return parent.get(d) === d ? d : root(parent.get(d));
  };
  for (const { updates: [first, ...rest] } of prs) {
    for (const u of rest) {
      parent.set(root(u.dependency), root(first.dependency));
    }
  }
  const groups = new Map();
  for (const pr of prs) {
    const key = root(pr.updates[0].dependency);
    if (!groups.has(key)) groups.set(key, { dependencies: new Set(), prs: [] });
    const g = groups.get(key);
    for (const u of pr.updates) g.dependencies.add(u.dependency);
    g.prs.push(pr);
  }
  const others = new Map(repos.map((r) => [r.repo, r.others]));
  return [...groups.values()]
    .map((g) => ({
      dependencies: [...g.dependencies].sort(),
      prs: g.prs.sort((a, b) => a.repo.localeCompare(b.repo)),
      otherOpenPRs: Object.fromEntries(
        [...new Set(g.prs.map((pr) => pr.repo))].sort()
          .map((repo) => [repo, others.get(repo)]),
      ),
    }))
    .sort((a, b) => b.prs.length - a.prs.length);
};

const ROLES = ["author", "commenter", "assignee"];

const involvement = (repos) => {
  const counts = new Map();
  for (let i = 0; i < repos.length; i += 10) {
    const chunk = repos.slice(i, i + 10);
    const data = graphql(
      "{" + chunk.flatMap((r, j) =>
        ROLES.map((role) =>
          `${role}${j}: search(query: "repo:${r} type:pr ${role}:${login} updated:>=${since}", type: ISSUE, first: 0) { issueCount }`
        )
      ).join("\n") + "}",
    );
    chunk.forEach((r, j) =>
      counts.set(
        r,
        ROLES.map((role) =>
          data[`${role}${j}`].issueCount
        ),
      )
    );
  }
  return counts;
};

const why = (counts) =>
  ["authored", "commented", "assigned"]
    .map((label, i) => [label, counts[i]])
    .filter(([, n]) => n > 0)
    .map(([label, n]) => `${label} ${n} PRs`)
    .join(", ") || "mentioned only";

if (!ownerName) {
  const byOwner = Map.groupBy(
    fetchRepos(discover().repos),
    (r) => ownerOf(r.repo),
  );
  print({
    since,
    owners: [...byOwner].map(([name, repos]) => ({
      name,
      repos: repos.length,
      prs: repos.reduce((n, r) => n + r.bots.length, 0),
      groups: group(repos.filter((r) => !r.stale)).length,
      stale: repos.filter((r) => r.stale).length,
    })).sort((a, b) => b.prs - a.prs),
  });
} else if (picked.length === 0) {
  const { owned, repos } = discover(ownerName);
  const fetched = fetchRepos(repos);
  const counts = involvement(
    fetched.map((r) => r.repo).filter((r) => !owned.includes(r)),
  );
  print({
    since,
    repos: fetched.map((r) => ({
      repo: r.repo,
      prs: r.bots.length,
      lastCommit: r.lastCommit,
      stale: r.stale,
      why: owned.includes(r.repo) ? "owned" : why(counts.get(r.repo)),
    })).sort((a, b) => b.prs - a.prs),
  });
} else {
  print({
    since,
    groups: group(fetchRepos(picked.map((name) => `${ownerName}/${name}`))),
  });
}
