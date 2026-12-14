import { execFileSync } from "node:child_process";

const days = Number(process.argv[2] ?? 180);
const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
const BOT = /renovate|dependabot/;

const gh = (...args) =>
  execFileSync("gh", args, { encoding: "utf8", maxBuffer: 1 << 30 });
const lines = (s) => s.split("\n").filter(Boolean);

const owned = lines(gh(
  "api",
  "--paginate",
  "user/repos?affiliation=owner&per_page=100",
  "--jq",
  ".[] | select(.archived | not) | .full_name",
));
const login = gh("api", "user", "--jq", ".login").trim();
const involved = [];
for (;;) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2100);
  const exclude = involved.map((r) => `-repo:${r}`).join(" ");
  const { total_count, items } = JSON.parse(gh(
    "api",
    "-X",
    "GET",
    "search/issues",
    "-f",
    `q=involves:${login} type:pr archived:false -user:${login} updated:>=${since} ${exclude}`,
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
const repos = [...new Set([...owned, ...involved])].sort();

const graphql = (query) =>
  JSON.parse(gh("api", "graphql", "-f", `query=${query}`)).data;

const fetched = [];
for (let i = 0; i < repos.length; i += 25) {
  const data = graphql(
    "{" + repos.slice(i, i + 25).map((r, j) => {
      const [owner, name] = r.split("/");
      return `r${j}: repository(owner: "${owner}", name: "${name}") {
      nameWithOwner
      defaultBranchRef { target { ... on Commit { committedDate } } }
      pullRequests(states: OPEN, first: 100) {
        pageInfo { hasNextPage } nodes { id author { login } }
      }
    }`;
    }).join("\n") + "}",
  );
  fetched.push(...Object.values(data));
}

const ids = fetched.flatMap((r) =>
  r.pullRequests.nodes.filter((pr) => BOT.test(pr.author?.login ?? "")).map((
    pr,
  ) => pr.id)
);
const details = new Map();
for (let i = 0; i < ids.length; i += 20) {
  const { nodes } = graphql(
    `{ nodes(ids: ${JSON.stringify(ids.slice(i, i + 20))}) {
    ... on PullRequest {
      id number title url body updatedAt mergeable reviewDecision headRefOid
      commits(last: 1) { nodes { commit { statusCheckRollup { state } } } }
    }
  } }`,
  );
  for (const pr of nodes) details.set(pr.id, pr);
}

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

const byOwner = {};
for (const repo of fetched) {
  if (repo.pullRequests.pageInfo.hasNextPage) {
    throw new Error(`${repo.nameWithOwner} has more than 100 open PRs`);
  }
  const owner = (byOwner[repo.nameWithOwner.split("/")[0]] ??= {
    repos: 0,
    prs: 0,
    groups: new Map(),
    stale: [],
  });
  owner.repos++;
  const all = repo.pullRequests.nodes;
  const bots = all.filter((pr) => BOT.test(pr.author?.login ?? ""))
    .map((pr) => ({ ...pr, ...details.get(pr.id) }));
  if (bots.length === 0) continue;
  owner.prs += bots.length;
  const lastCommit = repo.defaultBranchRef.target.committedDate;
  if (
    bots.length === all.length &&
    bots.every((pr) => pr.author.login.includes("dependabot")) &&
    lastCommit < since
  ) {
    owner.stale.push({
      repo: repo.nameWithOwner,
      lastCommit,
      prs: bots.map((pr) => pr.url),
    });
    continue;
  }
  for (const pr of bots) {
    const updates = parse(pr.body);
    const entry = {
      repo: repo.nameWithOwner,
      number: pr.number,
      url: pr.url,
      title: pr.title,
      author: pr.author.login,
      updatedAt: pr.updatedAt,
      head: pr.headRefOid,
      ci: pr.commits.nodes[0].commit.statusCheckRollup?.state ?? "NONE",
      review: pr.reviewDecision ?? "NONE",
      mergeable: pr.mergeable,
    };
    for (
      const u of updates.length
        ? updates
        : [{ dependency: pr.title, from: [], to: null }]
    ) {
      if (!owner.groups.has(u.dependency)) {
        owner.groups.set(u.dependency, { dependency: u.dependency, prs: [] });
      }
      owner.groups.get(u.dependency).prs.push({
        ...entry,
        from: u.from,
        to: u.to,
      });
    }
  }
}

const owners = Object.entries(byOwner)
  .filter(([, o]) => o.prs > 0)
  .map(([name, o]) => ({
    name,
    repos: o.repos,
    prs: o.prs,
    groups: [...o.groups.values()]
      .map((g) => ({
        ...g,
        prs: g.prs.sort((a, b) => a.repo.localeCompare(b.repo)),
      }))
      .sort((a, b) => b.prs.length - a.prs.length),
    stale: o.stale,
  }))
  .sort((a, b) => b.prs - a.prs);

console.log(JSON.stringify({ since, owners }, null, 2));
