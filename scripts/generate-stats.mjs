#!/usr/bin/env node
import { writeFileSync, mkdirSync } from "node:fs";

const USERNAME = process.env.GITHUB_USERNAME || "Derling07";
const TOKEN = process.env.GITHUB_TOKEN || "";

const headers = {
  "Accept": "application/vnd.github+json",
  "User-Agent": "Derling07-profile-stats",
  ...(TOKEN ? { "Authorization": `Bearer ${TOKEN}` } : {}),
};

async function ghJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`GitHub REST ${res.status} for ${url}`);
  return res.json();
}

async function ghGraphQL(query, variables) {
  if (!TOKEN) return null;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.data || null;
}

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const LANG_COLORS = {
  TypeScript: "#3178C6",
  Python: "#3572A5",
  JavaScript: "#F1E05A",
  PLpgSQL: "#58A6FF",
  CSS: "#563D7C",
  HTML: "#E34C26",
  Shell: "#89E051",
  PHP: "#4F5D95",
  Java: "#B07219",
  "C++": "#F34B7D",
  Dockerfile: "#384D54",
};

async function main() {
  const user = await ghJson(`https://api.github.com/users/${USERNAME}`);
  const repos = await ghJson(`https://api.github.com/users/${USERNAME}/repos?per_page=100&type=owner`);
  const ownRepos = repos.filter((r) => !r.fork);

  const totalStars = ownRepos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
  const publicRepos = user.public_repos ?? ownRepos.length;

  // Fetch languages across owned public repos
  const langBytes = {};
  for (const r of ownRepos) {
    try {
      const langs = await ghJson(`https://api.github.com/repos/${USERNAME}/${r.name}/languages`);
      for (const [lang, bytes] of Object.entries(langs)) {
        langBytes[lang] = (langBytes[lang] || 0) + Number(bytes);
      }
    } catch {
      // skip empty/inaccessible repo
    }
  }

  // GraphQL for accurate commits, PRs, issues, contributions
  let commits = 0;
  let prs = 0;
  let contributedTo = 0;
  const gql = await ghGraphQL(
    `query($login: String!) {
      user(login: $login) {
        contributionsCollection {
          totalCommitContributions
          restrictedContributionsCount
          totalPullRequestContributions
          totalRepositoryContributions
        }
        pullRequests(first: 1) { totalCount }
        repositoriesContributedTo(first: 1, contributionTypes: [COMMIT, PULL_REQUEST]) { totalCount }
      }
    }`,
    { login: USERNAME }
  );

  if (gql?.user) {
    const cc = gql.user.contributionsCollection;
    commits = (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0);
    prs = gql.user.pullRequests?.totalCount ?? cc.totalPullRequestContributions ?? 0;
    contributedTo = gql.user.repositoriesContributedTo?.totalCount ?? cc.totalRepositoryContributions ?? 0;
  } else {
    // Fallback via REST search if no GraphQL token
    try {
      const prSearch = await ghJson(`https://api.github.com/search/issues?q=author:${USERNAME}+type:pr`);
      prs = prSearch.total_count || 0;
    } catch {}
    contributedTo = ownRepos.length;
  }

  const now = new Date().toISOString().slice(0, 10);

  // Build Overview SVG (420x200)
  const overviewSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 200" width="420" height="200" role="img" aria-label="${esc(USERNAME)} GitHub Stats">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0B0F17"/>
      <stop offset="100%" stop-color="#06090F"/>
    </linearGradient>
  </defs>
  <style>
    .mono { font-family: 'JetBrains Mono', 'Fira Code', Consolas, Menlo, monospace; }
    .hdr { fill: #58A6FF; font-size: 12.5px; font-weight: 700; letter-spacing: 1px; }
    .sub { fill: #6E7681; font-size: 10px; }
    .k { fill: #8B949E; font-size: 12px; }
    .v { fill: #E6EDF8; font-size: 13px; font-weight: 700; }
    .accent { fill: #58A6FF; font-size: 13px; font-weight: 700; }
  </style>
  <rect x="1" y="1" width="418" height="198" rx="10" fill="url(#bg)" stroke="#1E293B" stroke-width="1.2"/>
  <text x="18" y="27" class="mono hdr">GITHUB.STATS // ${esc(USERNAME)}</text>
  <text x="402" y="27" text-anchor="end" class="mono sub">synced ${now}</text>
  <line x1="18" y1="38" x2="402" y2="38" stroke="#1E293B" stroke-width="0.9"/>

  <g class="mono">
    <circle cx="24" cy="64" r="3.5" fill="#58A6FF"/>
    <text x="38" y="68" class="k">Public Repositories</text>
    <text x="400" y="68" text-anchor="end" class="v">${publicRepos}</text>

    <circle cx="24" cy="92" r="3.5" fill="#2F81F7"/>
    <text x="38" y="96" class="k">Commits (last 12m)</text>
    <text x="400" y="96" text-anchor="end" class="accent">${commits}</text>

    <circle cx="24" cy="120" r="3.5" fill="#58A6FF"/>
    <text x="38" y="124" class="k">Pull Requests</text>
    <text x="400" y="124" text-anchor="end" class="v">${prs}</text>

    <circle cx="24" cy="148" r="3.5" fill="#2F81F7"/>
    <text x="38" y="152" class="k">Repos Contributed To</text>
    <text x="400" y="152" text-anchor="end" class="v">${contributedTo}</text>

    <circle cx="24" cy="176" r="3.5" fill="#58A6FF"/>
    <text x="38" y="180" class="k">Total Stars Earned</text>
    <text x="400" y="180" text-anchor="end" class="v">${totalStars}</text>
  </g>
</svg>
`;

  // Build Languages SVG (420x200)
  const totalBytes = Object.values(langBytes).reduce((a, b) => a + b, 0) || 1;
  const topLangs = Object.entries(langBytes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, bytes]) => ({
      name,
      pct: (bytes / totalBytes) * 100,
      color: LANG_COLORS[name] || "#58A6FF",
    }));

  // Stacked progress bar
  const barX = 18;
  const barY = 54;
  const barW = 384;
  let curX = barX;
  const barSegments = topLangs
    .map((l) => {
      const w = Math.max(3, (l.pct / 100) * barW);
      const seg = `<rect x="${curX.toFixed(1)}" y="${barY}" width="${w.toFixed(1)}" height="10" fill="${l.color}"/>`;
      curX += w;
      return seg;
    })
    .join("\n    ");

  const langRows = topLangs
    .map((l, idx) => {
      const y = 92 + idx * 21;
      const miniW = Math.max(4, (l.pct / 100) * 150);
      return `<circle cx="24" cy="${y - 4}" r="4" fill="${l.color}"/>
    <text x="36" y="${y}" class="k">${esc(l.name)}</text>
    <rect x="190" y="${y - 8}" width="150" height="6" rx="3" fill="#161B22"/>
    <rect x="190" y="${y - 8}" width="${miniW.toFixed(1)}" height="6" rx="3" fill="${l.color}"/>
    <text x="400" y="${y}" text-anchor="end" class="v">${l.pct.toFixed(1)}%</text>`;
    })
    .join("\n    ");

  const langsSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 200" width="420" height="200" role="img" aria-label="${esc(USERNAME)} Top Languages">
  <defs>
    <linearGradient id="bgL" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0B0F17"/>
      <stop offset="100%" stop-color="#06090F"/>
    </linearGradient>
    <clipPath id="barClip">
      <rect x="${barX}" y="${barY}" width="${barW}" height="10" rx="5"/>
    </clipPath>
  </defs>
  <style>
    .mono { font-family: 'JetBrains Mono', 'Fira Code', Consolas, Menlo, monospace; }
    .hdr { fill: #58A6FF; font-size: 12.5px; font-weight: 700; letter-spacing: 1px; }
    .sub { fill: #6E7681; font-size: 10px; }
    .k { fill: #E6EDF8; font-size: 11.5px; }
    .v { fill: #8B949E; font-size: 11.5px; font-weight: 600; }
  </style>
  <rect x="1" y="1" width="418" height="198" rx="10" fill="url(#bgL)" stroke="#1E293B" stroke-width="1.2"/>
  <text x="18" y="27" class="mono hdr">TOP.LANGUAGES // PUBLIC REPOS</text>
  <text x="402" y="27" text-anchor="end" class="mono sub">synced ${now}</text>
  <line x1="18" y1="38" x2="402" y2="38" stroke="#1E293B" stroke-width="0.9"/>
  <g clip-path="url(#barClip)">
    <rect x="${barX}" y="${barY}" width="${barW}" height="10" fill="#161B22"/>
    ${barSegments}
  </g>
  <g class="mono">
    ${langRows}
  </g>
</svg>
`;

  mkdirSync("assets", { recursive: true });
  writeFileSync("assets/stats-overview.svg", overviewSvg, "utf8");
  writeFileSync("assets/stats-languages.svg", langsSvg, "utf8");
  console.log("Generated stats SVGs:", { publicRepos, commits, prs, contributedTo, totalStars, topLangs: topLangs.map((l) => l.name) });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
