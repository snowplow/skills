# Developing the Snowplow plugin

This page explains how the repository is laid out and how to test a change before you publish it. To install and use the plugin, see the [README](README.md).

## Layout

```text
.
├── .claude-plugin/
│   └── marketplace.json          # Claude Code native catalog
├── .github/
│   └── workflows/
│       └── validate.yml          # checks that run on every pull request
├── .lycheeignore                 # sites the link check skips
├── .node-version                 # Node.js version the checks run on
├── .plugin/
│   └── marketplace.json          # open-plugin catalog
├── plugins/
│   └── snowplow/
│       ├── .claude-plugin/
│       │   └── plugin.json       # Claude Code native manifest
│       ├── .plugin/
│       │   └── plugin.json       # open-plugin manifest
│       ├── .mcp.json             # Snowplow MCP server (shared)
│       └── skills/               # bundled SKILL.md files (shared)
├── scripts/
│   ├── check-skills.mjs          # skill checks that run on every pull request
│   └── check-skills.test.mjs     # tests for the skill checks
├── .npmrc                        # seven-day minimum release age for npm packages
└── server.json                   # MCP Registry entry for the Snowplow MCP server
```

### Manifest formats

Two manifest formats coexist, so the repository works both as a native Claude Code marketplace and as a vendor-neutral open-plugin bundle for the [plugins CLI](https://www.npmjs.com/package/plugins):

- **`.claude-plugin/`**: read directly by Claude Code's `/plugin marketplace add`.
- **`.plugin/`**: the vendor-neutral open-plugin format. At install time, the `plugins` CLI translates it into the format each agent expects, such as `.claude-plugin/`, `.cursor-plugin/`, or `.codex-plugin/`.

The `.mcp.json` file and the `skills/` directory are shared by both formats, so there is no duplication there.

### MCP Registry entry

`server.json` describes the remote Snowplow MCP server for the [MCP Registry](https://registry.modelcontextprotocol.io), following the [`server.json` schema](https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json). The schema caps `title` and `description` at 100 characters each. Search keywords go under `_meta["io.modelcontextprotocol.registry/publisher-provided"]`, because the schema has no top-level keywords field. Each publish to the registry needs a new `version` in `server.json`.

## Make a change

The manifests are kept in sync by hand. When you change plugin metadata, such as the description or keywords:

- Update both `plugins/snowplow/.claude-plugin/plugin.json` and `plugins/snowplow/.plugin/plugin.json`.
- Update both `.claude-plugin/marketplace.json` and `.plugin/marketplace.json` if the change affects the catalog entry.
- Bump `version` in `plugins/snowplow/.plugin/plugin.json` when you release a change. Leave `version` out of `plugins/snowplow/.claude-plugin/plugin.json` and out of the plugin entry in `.claude-plugin/marketplace.json`: Claude Code updates an installed plugin only when its version string changes, and with no version in either file it tracks commits instead. Existing Claude Code installs then pick up each merge to `main` on their next marketplace update, without a bump. Installs that the `plugins` CLI makes for other agents, such as Codex or VS Code, are local copies, so whatever the version says, they update only when the user runs `npx plugins add` again.

To add a skill, create `plugins/snowplow/skills/<skill-name>/SKILL.md` with `name` and `description` frontmatter, then add it to the skills table in the [README](README.md). Before you add one, read the descriptions of the existing skills: if one already covers the request, extend it, for example with a file under its `references/` folder, instead of adding a second skill that competes for the same requests. End the description with a `Triggers:` list, and don't reuse a trigger phrase that another skill has. When a request could match two skills, say in both descriptions which one to use ("Not for …: use … instead"). Run `node scripts/check-skills.mjs` to check the result. The plugin descriptions in both `plugin.json` files and both `marketplace.json` files list the skill areas, so update all four if the new skill adds an area.

## Update mcp-remote

`plugins/snowplow/.mcp.json` pins [`mcp-remote`](https://www.npmjs.com/package/mcp-remote) to an exact version, such as `mcp-remote@0.16.7`, so that users never run a release we haven't tested. The plugin can change a user's Snowplow account, so a broken or compromised release must not reach users automatically.

- **When to bump**: within two working days of a security advisory for `mcp-remote` or one of its dependencies. Otherwise, bump only for a fix or feature we need, not because a new version is out.
- **Which version**: for a routine update, the newest release that has been out for at least seven days and isn't deprecated. For a security advisory, don't wait the seven days: pin the earliest release that fixes the advisory, so the pin moves as little as possible, and read the code changes in that release, because it hasn't been out long enough for other users to catch problems. In both cases, read the [release notes](https://github.com/punkpeye/mcp-remote/releases) and check the advisory list, `gh api "/advisories?ecosystem=npm&affects=mcp-remote"`.
- **Check the version**: from the repository root, with npm 11.10 or later, run `npm install --dry-run --ignore-scripts --no-save mcp-remote@<version>`. The repository's `.npmrc` sets `min-release-age=7`, so the command fails with `ETARGET` if the release, or any of its dependencies, is less than seven days old. For a security advisory, add `--min-release-age=0` to skip the wait. Then check that the release isn't deprecated with `npm view mcp-remote@<version> deprecated`, which prints nothing if it isn't. The setting only applies to npm commands run in this repository: users' agents start `mcp-remote` from their own projects, so the exact pin is what protects them.
- **What to change**: the pin in `plugins/snowplow/.mcp.json`, and, in a pull request to [`snowplow/documentation`](https://github.com/snowplow/documentation) released at the same time, every `mcp-remote` command on the [Snowplow MCP server](https://docs.snowplow.io/docs/ai/snowplow-mcp/) page (`docs/ai/snowplow-mcp/index.md`). Bump `version` in `plugins/snowplow/.plugin/plugin.json`, then test the connection as described in [Test locally](#test-locally).

## Test locally

To install your local checkout without publishing it:

```bash
npx plugins add /path/to/skills
```

To inspect what the CLI discovers, without installing anything:

```bash
npx plugins discover /path/to/skills
```

The same command works against the published repository:

```bash
npx plugins discover snowplow/skills
```

In Claude Code, you can also add the local checkout as a marketplace. If you already added the published marketplace, remove it first with `/plugin marketplace remove snowplow`, because both use the name `snowplow`.

```text
/plugin marketplace add /path/to/skills
/plugin install snowplow@snowplow
```

Claude Code loads a plugin from a local marketplace in place, so your edits take effect after `/reload-plugins`, without a version bump.

## Checks on pull requests

Every pull request runs [`.github/workflows/validate.yml`](.github/workflows/validate.yml). It fails if:

- A JSON file doesn't parse.
- The `.claude-plugin/` and `.plugin/` copies of `marketplace.json` aren't identical, or the two copies of `plugin.json` differ in anything other than `version`.
- `.claude-plugin/plugin.json` or the plugin entry in `.claude-plugin/marketplace.json` has a `version`, or `.plugin/plugin.json` has none.
- `server.json` breaks the MCP Registry schema, for example a `description` over 100 characters, or its `$schema` isn't the schema URL the workflow checks against.
- `claude plugin validate` reports an error for the plugin or the marketplace. Warnings, such as the missing version, don't fail the check.
- A skill breaks a rule in [`scripts/check-skills.mjs`](scripts/check-skills.mjs): its `name` isn't its folder name, its description is missing, is over 1024 characters or doesn't end with a `Triggers:` list, two skills share a name or a trigger phrase, its `SKILL.md` is over 500 lines, it isn't in the README skills table, or one of its Markdown files points to a file under `references/`, `scripts/`, `templates/`, `examples/` or `troubleshooting/` that doesn't exist.
- `npx plugins discover .` doesn't find the plugin.
- A link in `README.md` or `DEVELOPMENT.md` is broken. To skip a site that blocks automated clients, add a pattern to [`.lycheeignore`](.lycheeignore).
- [actionlint](https://github.com/rhysd/actionlint) finds a problem in a workflow file.

To reproduce a failure locally, run these commands from the repository root. They need `jq`, Node.js (the version in [`.node-version`](.node-version)), [uv](https://docs.astral.sh/uv/) and Docker:

```bash
git ls-files -z '*.json' | xargs -0 -n1 jq -e -s 'length == 1' > /dev/null
uvx check-jsonschema==0.40.0 --schemafile https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json server.json
npx --yes @anthropic-ai/claude-code@2.1.332 plugin validate plugins/snowplow
npx --yes @anthropic-ai/claude-code@2.1.332 plugin validate .
node --test scripts/check-skills.test.mjs
node scripts/check-skills.mjs
npx --yes plugins@1.3.9 discover .
docker run --rm -v "$PWD:/input" -w /input lycheeverse/lychee:0.24.2 --no-progress --max-retries 3 README.md DEVELOPMENT.md
docker run --rm -v "$PWD:/repo" -w /repo rhysd/actionlint:1.7.12
```

For the manifest check, copy the commands from the "Manifest copies match" step in the workflow. The `check-jsonschema` command above doesn't check the `$schema` URL: for that, copy the commands from the "server.json matches the MCP Registry schema" step.

The workflow pins each action to a commit SHA, with its version in a comment, and the actionlint image to a digest after its version tag. When you update one, change the version and the SHA or digest together.
