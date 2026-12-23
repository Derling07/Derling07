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
  Python: "#A371F7",
  TypeScript: "#D2A8FF",
  PLpgSQL: "#E879F9",
  JavaScript: "#F0ABFC",
  CSS: "#8B5CF6",
  HTML: "#C084FC",
  Shell: "#A78BFA",
  PHP: "#7C3AED",
  Java: "#9333EA",
  "C++": "#EC4899",
  Dockerfile: "#6D28D9",
};

function buildActivitySvg(days, totalYear, now) {
  const last30 = days.slice(-30);
  const total30 = last30.reduce((s, d) => s + d.contributionCount, 0);
  const maxVal = Math.max(4, ...last30.map((d) => d.contributionCount));
  const yMax = Math.ceil(maxVal / 2) * 2;

  const W = 856;
  const H = 230;
  const padL = 48;
  const padR = 24;
  const padT = 56;
  const padB = 36;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const pts = last30.map((d, i) => {
    const x = padL + (i / Math.max(1, last30.length - 1)) * plotW;
    const y = padT + plotH - (d.contributionCount / yMax) * plotH;
    return { x, y, count: d.contributionCount, date: d.date };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const areaPath = pts.length
    ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
    : "";

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((f) => {
    const y = padT + plotH * (1 - f);
    const val = Math.round(yMax * f);
    return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#23163B" stroke-width="0.9"/>
    <text x="${padL - 10}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="mono axis">${val}</text>`;
  }).join("\n    ");

  const xLabels = pts
    .filter((_, i) => i === 0 || i === 7 || i === 14 || i === 21 || i === pts.length - 1)
    .map((p) => {
      const lbl = p.date.slice(5);
      return `<text x="${p.x.toFixed(1)}" y="${H - 12}" text-anchor="middle" class="mono axis">${lbl}</text>`;
    })
    .join("\n    ");

  const dots = pts
    .filter((p) => p.count > 0)
    .map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.4" fill="#E879F9" stroke="#0A0612" stroke-width="1.4"><title>${p.date}: ${p.count}</title></circle>`)
    .join("\n    ");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(USERNAME)} Contribution Activity Graph">
  <defs>
    <linearGradient id="actBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#120A1F"/>
      <stop offset="100%" stop-color="#0A0612"/>
    </linearGradient>
    <linearGradient id="actFill" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#E879F9" stop-opacity="0.34"/>
      <stop offset="55%" stop-color="#A371F7" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#A371F7" stop-opacity="0.01"/>
    </linearGradient>
    <linearGradient id="actStroke" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#A371F7"/>
      <stop offset="50%" stop-color="#D2A8FF"/>
      <stop offset="100%" stop-color="#E879F9"/>
    </linearGradient>
  </defs>
  <style>
    .mono { font-family: 'JetBrains Mono', 'Fira Code', Consolas, Menlo, monospace; }
    .hdr { fill: #D2A8FF; font-size: 12.5px; font-weight: 700; letter-spacing: 1px; }
    .sub { fill: #9B8FB8; font-size: 10.5px; }
    .axis { fill: #8473A6; font-size: 10px; }
  </style>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="10" fill="url(#actBg)" stroke="#2D1E4A" stroke-width="1.2"/>
  <text x="18" y="27" class="mono hdr">ACTIVITY.GRAPH // LAST 30 DAYS</text>
  <text x="${W - 18}" y="27" text-anchor="end" class="mono sub">${total30} in 30d · ${totalYear} in 12m · synced ${now}</text>
  <line x1="18" y1="38" x2="${W - 18}" y2="38" stroke="#2D1E4A" stroke-width="0.9"/>
  <g>
    ${gridLines}
    ${areaPath ? `<path d="${areaPath}" fill="url(#actFill)"/>` : ""}
    ${linePath ? `<path d="${linePath}" fill="none" stroke="url(#actStroke)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` : ""}
    ${dots}
    ${xLabels}
  </g>
</svg>
`;
}

async function main() {
  const user = await ghJson(`https://api.github.com/users/${USERNAME}`);
  const repos = await ghJson(`https://api.github.com/users/${USERNAME}/repos?per_page=100&type=owner`);
  const ownRepos = repos.filter((r) => !r.fork);

  const totalStars = ownRepos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
  const publicRepos = user.public_repos ?? ownRepos.length;

  const langBytes = {};
  for (const r of ownRepos) {
    try {
      const langs = await ghJson(`https://api.github.com/repos/${USERNAME}/${r.name}/languages`);
      for (const [lang, bytes] of Object.entries(langs)) {
        langBytes[lang] = (langBytes[lang] || 0) + Number(bytes);
      }
    } catch {}
  }

  let commits = 0;
  let prs = 0;
  let contributedTo = 0;
  let calendarDays = [];
  let totalYearContribs = 0;

  const gql = await ghGraphQL(
    `query($login: String!) {
      user(login: $login) {
        contributionsCollection {
          totalCommitContributions
          restrictedContributionsCount
          totalPullRequestContributions
          totalRepositoryContributions
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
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
    const cal = cc.contributionCalendar;
    totalYearContribs = cal?.totalContributions ?? commits;
    calendarDays = (cal?.weeks || []).flatMap((w) => w.contributionDays || []);
  } else {
    try {
      const prSearch = await ghJson(`https://api.github.com/search/issues?q=author:${USERNAME}+type:pr`);
      prs = prSearch.total_count || 0;
    } catch {}
    contributedTo = ownRepos.length;
  }

  const now = new Date().toISOString().slice(0, 10);

  const overviewSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 200" width="420" height="200" role="img" aria-label="${esc(USERNAME)} GitHub Stats">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#120A1F"/>
      <stop offset="100%" stop-color="#0A0612"/>
    </linearGradient>
  </defs>
  <style>
    .mono { font-family: 'JetBrains Mono', 'Fira Code', Consolas, Menlo, monospace; }
    .hdr { fill: #D2A8FF; font-size: 12.5px; font-weight: 700; letter-spacing: 1px; }
    .sub { fill: #8473A6; font-size: 10px; }
    .k { fill: #B7A8D6; font-size: 12px; }
    .v { fill: #F3ECFF; font-size: 13px; font-weight: 700; }
    .accent { fill: #E879F9; font-size: 13px; font-weight: 700; }
  </style>
  <rect x="1" y="1" width="418" height="198" rx="10" fill="url(#bg)" stroke="#2D1E4A" stroke-width="1.2"/>
  <text x="18" y="27" class="mono hdr">GITHUB.STATS // ${esc(USERNAME)}</text>
  <text x="402" y="27" text-anchor="end" class="mono sub">synced ${now}</text>
  <line x1="18" y1="38" x2="402" y2="38" stroke="#2D1E4A" stroke-width="0.9"/>

  <g class="mono">
    <circle cx="24" cy="64" r="3.5" fill="#D2A8FF"/>
    <text x="38" y="68" class="k">Public Repositories</text>
    <text x="400" y="68" text-anchor="end" class="v">${publicRepos}</text>

    <circle cx="24" cy="92" r="3.5" fill="#E879F9"/>
    <text x="38" y="96" class="k">Commits (last 12m)</text>
    <text x="400" y="96" text-anchor="end" class="accent">${commits}</text>

    <circle cx="24" cy="120" r="3.5" fill="#A371F7"/>
    <text x="38" y="124" class="k">Pull Requests</text>
    <text x="400" y="124" text-anchor="end" class="v">${prs}</text>

    <circle cx="24" cy="148" r="3.5" fill="#D2A8FF"/>
    <text x="38" y="152" class="k">Repos Contributed To</text>
    <text x="400" y="152" text-anchor="end" class="v">${contributedTo}</text>

    <circle cx="24" cy="176" r="3.5" fill="#A371F7"/>
    <text x="38" y="180" class="k">Total Stars Earned</text>
    <text x="400" y="180" text-anchor="end" class="v">${totalStars}</text>
  </g>
</svg>
`;

  const totalBytes = Object.values(langBytes).reduce((a, b) => a + b, 0) || 1;
  const topLangs = Object.entries(langBytes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, bytes]) => ({
      name,
      pct: (bytes / totalBytes) * 100,
      color: LANG_COLORS[name] || "#D2A8FF",
    }));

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
    <rect x="190" y="${y - 8}" width="150" height="6" rx="3" fill="#1D1233"/>
    <rect x="190" y="${y - 8}" width="${miniW.toFixed(1)}" height="6" rx="3" fill="${l.color}"/>
    <text x="400" y="${y}" text-anchor="end" class="v">${l.pct.toFixed(1)}%</text>`;
    })
    .join("\n    ");

  const langsSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 200" width="420" height="200" role="img" aria-label="${esc(USERNAME)} Top Languages">
  <defs>
    <linearGradient id="bgL" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#120A1F"/>
      <stop offset="100%" stop-color="#0A0612"/>
    </linearGradient>
    <clipPath id="barClip">
      <rect x="${barX}" y="${barY}" width="${barW}" height="10" rx="5"/>
    </clipPath>
  </defs>
  <style>
    .mono { font-family: 'JetBrains Mono', 'Fira Code', Consolas, Menlo, monospace; }
    .hdr { fill: #D2A8FF; font-size: 12.5px; font-weight: 700; letter-spacing: 1px; }
    .sub { fill: #8473A6; font-size: 10px; }
    .k { fill: #F3ECFF; font-size: 11.5px; }
    .v { fill: #B7A8D6; font-size: 11.5px; font-weight: 600; }
  </style>
  <rect x="1" y="1" width="418" height="198" rx="10" fill="url(#bgL)" stroke="#2D1E4A" stroke-width="1.2"/>
  <text x="18" y="27" class="mono hdr">TOP.LANGUAGES // PUBLIC REPOS</text>
  <text x="402" y="27" text-anchor="end" class="mono sub">synced ${now}</text>
  <line x1="18" y1="38" x2="402" y2="38" stroke="#2D1E4A" stroke-width="0.9"/>
  <g clip-path="url(#barClip)">
    <rect x="${barX}" y="${barY}" width="${barW}" height="10" fill="#1D1233"/>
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
  if (calendarDays.length > 0) {
    const activitySvg = buildActivitySvg(calendarDays, totalYearContribs, now);
    writeFileSync("assets/activity-graph.svg", activitySvg, "utf8");
  }
  console.log("Generated violet stats & activity SVGs:", { publicRepos, commits, prs, contributedTo, totalStars, days: calendarDays.length, totalYearContribs });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
