# GitHub Actions Variables and Secrets Export

Exports GitHub Actions repository variables and secret names from your personal repositories into a CSV.

Secrets cannot be read back from GitHub, so secret rows leave `value` empty. Variable rows include the variable value.

## Usage

Create a GitHub token with access to the repositories you want to inspect. For private repositories, a classic token with `repo` access works.

```sh
GITHUB_TOKEN=ghp_your_token_here npm start
```

The script writes `github-actions-vars-secrets.csv` by default.

To choose a different output path:

```sh
GITHUB_TOKEN=ghp_your_token_here npm start -- output.csv
```
