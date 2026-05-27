import { writeFile } from "node:fs/promises";

const GITHUB_API = "https://api.github.com";
const token = process.env.GITHUB_TOKEN;
const outputPath = process.argv[2] ?? "github-actions-vars-secrets.csv";

if (!token) {
  console.error("Missing GITHUB_TOKEN environment variable.");
  console.error(
    "Create a token with access to repo Actions variables/secrets, then run:",
  );
  console.error("  GITHUB_TOKEN=ghp_... npm start");
  process.exit(1);
}

async function github(path) {
  const response = await fetch(`${GITHUB_API}${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "actions-vars-checker",
    },
  });

  if (!response.ok) {
    const body = await response.text();
    const error = new Error(
      `GitHub API ${response.status} for ${path}: ${body}`,
    );
    error.status = response.status;
    throw error;
  }

  return response.json();
}

async function paginated(path, key = null) {
  const items = [];
  let page = 1;

  while (true) {
    const separator = path.includes("?") ? "&" : "?";
    const data = await github(`${path}${separator}per_page=100&page=${page}`);
    const pageItems = key ? data[key] : data;

    if (!Array.isArray(pageItems) || pageItems.length === 0) {
      break;
    }

    items.push(...pageItems);

    if (pageItems.length < 100) {
      break;
    }

    page += 1;
  }

  return items;
}

function csvCell(value) {
  const text = value == null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function csvRow(row) {
  return [row.repo, row.name, row.type, row.value].map(csvCell).join(",");
}

async function collectRepoRows(repo) {
  const repoName = repo.full_name;
  const rows = [];

  try {
    const variables = await paginated(
      `/repos/${repoName}/actions/variables`,
      "variables",
    );

    for (const variable of variables) {
      rows.push({
        repo: repoName,
        name: variable.name,
        type: "variable",
        value: variable.value,
      });
    }
  } catch (error) {
    console.warn(`Skipping variables for ${repoName}: ${error.message}`);
  }

  try {
    const secrets = await paginated(
      `/repos/${repoName}/actions/secrets`,
      "secrets",
    );

    for (const secret of secrets) {
      rows.push({
        repo: repoName,
        name: secret.name,
        type: "secret",
        value: "",
      });
    }
  } catch (error) {
    console.warn(`Skipping secrets for ${repoName}: ${error.message}`);
  }

  return rows;
}

async function main() {
  const user = await github("/user");
  const repos = await paginated("/user/repos?affiliation=owner&sort=full_name");
  const personalRepos = repos.filter(
    (repo) => repo.owner?.login === user.login,
  );

  const rows = [["repo", "name", "type", "value"].join(",")];

  for (const repo of personalRepos) {
    console.log(`Checking ${repo.full_name}`);
    const repoRows = await collectRepoRows(repo);
    rows.push(...repoRows.map(csvRow));
  }

  await writeFile(outputPath, `${rows.join("\n")}\n`, "utf8");
  console.log(`Wrote ${rows.length - 1} rows to ${outputPath}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
