# Developing the Snowplow plugin

This page explains how the repository is laid out and how to test a change before you publish it. To install and use the plugin, see the [README](README.md).

## Layout

```text
.
├── .claude-plugin/
│   └── marketplace.json          # Claude Code native catalog
├── .github/
│   ├── scripts/
│   │   ├── check-server-version.sh   # fails if a changed server.json reuses a published version
│   │   └── install-mcp-publisher.sh  # pinned, signature-checked mcp-publisher
│   └── workflows/
│       ├── publish-registry.yml  # publishes server.json to the MCP Registry
│       └── validate.yml          # checks that run on every pull request
├── .lycheeignore                 # sites the link check skips
├── .node-version                 # Node.js version the checks run on
├── .plugin/
│   └── marketplace.json          # open-plugin catalog
├── plugins/
│   └── snowplow/
│       ├── .claude-plugin/
│       │   ├── icon.png          # plugin directory listing icon, 512×512 PNG
│       │   └── plugin.json       # Claude Code native manifest
│       ├── .plugin/
│       │   └── plugin.json       # open-plugin manifest
│       ├── .mcp.json             # Snowplow MCP server (shared)
│       ├── README.md             # plugin README: what it runs and connects to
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

`plugins/snowplow/README.md` describes what the plugin runs and connects to. Plugin directories require a README in the plugin folder and check it in their security review, so keep it accurate: update it when you change the server URL, the OAuth callback port or the command in `.mcp.json`, or when a skill starts using another external service or storing another credential.

### MCP Registry entry

`server.json` describes the remote Snowplow MCP server for the [MCP Registry](https://registry.modelcontextprotocol.io), following the [`server.json` schema](https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json). The schema caps `title` and `description` at 100 characters each. Search keywords go under `_meta["io.modelcontextprotocol.registry/publisher-provided"]`, because the schema has no top-level keywords field. Each publish to the registry needs a new `version` in `server.json`: see [Publish to the MCP Registry](#publish-to-the-mcp-registry).

## Make a change

The manifests are kept in sync by hand. When you change plugin metadata, such as the description or keywords:

- Update both `plugins/snowplow/.claude-plugin/plugin.json` and `plugins/snowplow/.plugin/plugin.json`.
- Update both `.claude-plugin/marketplace.json` and `.plugin/marketplace.json` if the change affects the catalog entry.
- Bump `version` in `plugins/snowplow/.plugin/plugin.json` when you release a change. Leave `version` out of `plugins/snowplow/.claude-plugin/plugin.json` and out of the plugin entry in `.claude-plugin/marketplace.json`: Claude Code updates an installed plugin only when its version string changes, and with no version in either file it tracks commits instead. Existing Claude Code installs then pick up each merge to `main` on their next marketplace update, without a bump. Installs that the `plugins` CLI makes for other agents, such as Codex or VS Code, are local copies, so whatever the version says, they update only when the user runs `npx plugins add` again.

To add a skill, create `plugins/snowplow/skills/<skill-name>/SKILL.md` with `name` and `description` frontmatter, then add it to the skills table in the [README](README.md). Before you add one, read the descriptions of the existing skills: if one already covers the request, extend it, for example with a file under its `references/` folder, instead of adding a second skill that competes for the same requests. End the description with a `Triggers:` list, and don't reuse a trigger phrase that another skill has. When a request could match two skills, say in both descriptions which one to use ("Not for …: use … instead"). Add a row for it to the `Other skills` table in `plugins/snowplow/skills/onboarding/SKILL.md`, saying when to use it and where the onboarding hands over to it. Run `node scripts/check-skills.mjs` to check the result. The plugin descriptions in both `plugin.json` files and both `marketplace.json` files list the skill areas, so update all four if the new skill adds an area.

### Node.js version

The docs give one minimum Node.js version, currently 24.15: in `README.md`, `plugins/snowplow/README.md`, `plugins/snowplow/skills/onboarding/SKILL.md` and `plugins/snowplow/skills/onboarding/references/instrumentation.md`. It follows the major version in [`.node-version`](.node-version), which CI runs on, raised to the highest minimum that the tools the skills run declare. Snowtype currently declares `>=24.15.0`. When you change `.node-version` or bump `mcp-remote`, check the declared minimums with `npm view <package>@<version> engines`, for `mcp-remote`'s dependencies too, and update all four files if the minimum goes up.

## Update mcp-remote

`plugins/snowplow/.mcp.json` pins [`mcp-remote`](https://www.npmjs.com/package/mcp-remote) to an exact version, such as `mcp-remote@0.16.7`, so that users never run a release we haven't tested. The plugin can change a user's Snowplow account, so a broken or compromised release must not reach users automatically.

- **When to bump**: within two working days of a security advisory for `mcp-remote` or one of its dependencies. Otherwise, bump only for a fix or feature we need, not because a new version is out.
- **Which version**: for a routine update, the newest release that has been out for at least seven days and isn't deprecated. For a security advisory, don't wait the seven days: pin the earliest release that fixes the advisory, so the pin moves as little as possible, and read the code changes in that release, because it hasn't been out long enough for other users to catch problems. In both cases, read the [release notes](https://github.com/punkpeye/mcp-remote/releases) and check the advisory list, `gh api "/advisories?ecosystem=npm&affects=mcp-remote"`.
- **Check the version**: from the repository root, with npm 11.10 or later, run `npm install --dry-run --ignore-scripts --no-save mcp-remote@<version>`. The repository's `.npmrc` sets `min-release-age=7`, so the command fails with `ETARGET` if the release, or any of its dependencies, is less than seven days old. For a security advisory, add `--min-release-age=0` to skip the wait. Then check that the release isn't deprecated with `npm view mcp-remote@<version> deprecated`, which prints nothing if it isn't. The setting only applies to npm commands run in this repository: users' agents start `mcp-remote` from their own projects, so the exact pin is what protects them.
- **What to change**: the pin in `plugins/snowplow/.mcp.json`, and, in a pull request to [`snowplow/documentation`](https://github.com/snowplow/documentation) released at the same time, every `mcp-remote` command on the [Snowplow MCP server](https://docs.snowplow.io/docs/ai/snowplow-mcp/) page (`docs/ai/snowplow-mcp/index.md`). Bump `version` in `plugins/snowplow/.plugin/plugin.json`, then test the connection as described in [Test locally](#test-locally).

## Publish to the MCP Registry

Merging a change to `server.json` into `main` publishes it to the MCP Registry: [`.github/workflows/publish-registry.yml`](.github/workflows/publish-registry.yml) runs `mcp-publisher login` and `mcp-publisher publish`. It doesn't run `mcp-publisher validate` first, because the registry validates `server.json` during `publish` and stores nothing if the file is invalid. The pull request checks run `validate` before merge instead.

Every publish needs a new `version` in `server.json`. The registry accepts each version only once, so the pull request checks fail if `server.json` changes and its `version` is already published, for example after a revert.

The workflow logs in with HTTP domain verification for `snowplow.io`. The registry checks the signature against the public key served at `https://snowplow.io/.well-known/mcp-registry-auth`, which grants the `io.snowplow/*` namespace. The private key is the `MCP_REGISTRY_PRIVATE_KEY` secret of the `mcp-registry` environment, as the 64-character hex Ed25519 key: `mcp-publisher` rejects PEM. The environment only allows `main`, so a workflow on another branch can't read the key.

### If the workflow fails

Read the run's log first:

- **`already exists`**: that `version` is already published. Bump it in a new pull request.
- **The "Check the private key format" step fails**: the secret isn't the 64-character hex private key. Set it again as described in [Set the private key secret](#set-the-private-key-secret).
- **A login error**: the secret doesn't match the key served at `snowplow.io`, or that key has changed.
- **A network or registry error**: run the workflow again from the Actions tab with **Run workflow** on `main`.

To publish by hand, you need the private key, `curl` and [cosign](https://docs.sigstore.dev/cosign/system_config/installation/) (`brew install cosign`). From the repository root, on an up-to-date `main`:

```bash
.github/scripts/install-mcp-publisher.sh /tmp/mcp-publisher
read -rs MCP_PRIVATE_KEY && export MCP_PRIVATE_KEY   # paste the hex key; it isn't echoed or kept in history
/tmp/mcp-publisher/mcp-publisher login http --domain snowplow.io
/tmp/mcp-publisher/mcp-publisher publish
/tmp/mcp-publisher/mcp-publisher logout
unset MCP_PRIVATE_KEY
```

### Set the private key secret

If you have the key as a PEM file, write its hex form to a temporary file. This needs OpenSSL 3, such as `brew install openssl`: the LibreSSL `openssl` that ships with macOS can't read Ed25519 keys. Run every block below in the same shell. `mktemp` creates the file outside the repository, readable only by you, and the `trap` deletes it when the shell exits, so the key can't be committed by mistake.

```bash
keyfile="$(mktemp)"
trap 'rm -f "$keyfile"' EXIT
openssl pkey -in key.pem -noout -text | sed -n '/priv:/,/pub:/p' | sed '1d;$d' | tr -d ' :\n' > "$keyfile"
```

The file must hold exactly 64 hex characters, with no `priv:` label, colons or spaces. Before you save it, check that it matches the public key that `snowplow.io` serves: the two lines this prints must show the same value.

```bash
printf '302e020100300506032b657004220420%s' "$(cat "$keyfile")" | xxd -r -p \
  | openssl pkey -inform DER -pubout -outform DER | tail -c 32 | base64
curl -s https://snowplow.io/.well-known/mcp-registry-auth | sed 's/.*p=//'
```

Then set the secret from the file rather than pasting it, so no stray characters get in, and delete the file:

```bash
gh secret set MCP_REGISTRY_PRIVATE_KEY --env mcp-registry --repo snowplow/skills < "$keyfile"
rm -f "$keyfile"
```

The publish workflow checks the secret's format before it logs in, and its error message says what is wrong with it, without printing it.

### Update mcp-publisher

[`.github/scripts/install-mcp-publisher.sh`](.github/scripts/install-mcp-publisher.sh) pins [`mcp-publisher`](https://github.com/modelcontextprotocol/registry/releases) in `MCP_PUBLISHER_VERSION` and checks the release's Sigstore signature before it extracts the binary. The publish workflow and the pull request checks both use it. Follow the same rules as for [mcp-remote](#update-mcp-remote): bump within two working days of a security advisory, otherwise only for a fix or feature we need, and pick a release that has been out for at least seven days. To see when a release came out, run `gh api repos/modelcontextprotocol/registry/releases/tags/<version> --jq .published_at`. Change the version only in the script.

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
- `mcp-publisher validate` rejects `server.json`. It calls the live registry, so it also fails while the registry is down.
- `server.json` changed but its `version` is already published to the registry. This check also calls the live registry.
- `claude plugin validate` reports an error for the plugin or the marketplace. Warnings, such as the missing version, don't fail the check.
- A skill breaks a rule in [`scripts/check-skills.mjs`](scripts/check-skills.mjs): its `name` isn't its folder name, its description is missing, is over 1024 characters or doesn't end with a `Triggers:` list, two skills share a name or a trigger phrase, its `SKILL.md` is over 500 lines, it isn't in the README skills table, the `onboarding` skill doesn't name it in backticks, or one of its Markdown files points to a file under `references/`, `scripts/`, `templates/`, `examples/` or `troubleshooting/` that doesn't exist.
- `npx plugins discover .` doesn't find the plugin.
- A link in `README.md`, `DEVELOPMENT.md` or `plugins/snowplow/README.md` is broken. To skip a site that blocks automated clients, add a pattern to [`.lycheeignore`](.lycheeignore).
- [actionlint](https://github.com/rhysd/actionlint) finds a problem in a workflow file.

To reproduce a failure locally, run these commands from the repository root. They need `jq`, Node.js (the version in [`.node-version`](.node-version)), [uv](https://docs.astral.sh/uv/), cosign and Docker:

```bash
git ls-files -z '*.json' | xargs -0 -n1 jq -e -s 'length == 1' > /dev/null
uvx check-jsonschema==0.40.0 --schemafile https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json server.json
.github/scripts/install-mcp-publisher.sh /tmp/mcp-publisher && /tmp/mcp-publisher/mcp-publisher validate server.json
git fetch origin main && .github/scripts/check-server-version.sh
npx --yes @anthropic-ai/claude-code@2.1.332 plugin validate plugins/snowplow
npx --yes @anthropic-ai/claude-code@2.1.332 plugin validate .
node --test scripts/check-skills.test.mjs
node scripts/check-skills.mjs
npx --yes plugins@1.3.9 discover .
docker run --rm -v "$PWD:/input" -w /input lycheeverse/lychee:0.24.2 --no-progress --max-retries 3 README.md DEVELOPMENT.md plugins/snowplow/README.md
docker run --rm -v "$PWD:/repo" -w /repo rhysd/actionlint:1.7.12
```

For the manifest check, copy the commands from the "Manifest copies match" step in the workflow. The `check-jsonschema` command above doesn't check the `$schema` URL: for that, copy the commands from the "server.json matches the MCP Registry schema" step.

The workflow pins each action to a commit SHA, with its version in a comment, and the actionlint image to a digest after its version tag. When you update one, change the version and the SHA or digest together.
