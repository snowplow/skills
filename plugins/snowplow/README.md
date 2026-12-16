# Snowplow plugin

This plugin connects your coding agent to your Snowplow account. It bundles the Snowplow MCP server with Snowplow skills, so the agent can design your tracking, add trackers to your app, inspect your pipeline, manage Signals, diagnose and recover failed events, and query your data.

## Install

In Claude Code:

```text
/plugin marketplace add snowplow/skills
/plugin install snowplow@snowplow
```

In Cursor, Codex, and other agents:

```bash
npx plugins add snowplow/skills
```

For other install options and a description of each skill, see the [repository README](https://github.com/snowplow/skills).

## What the plugin runs

The plugin runs one local process: [`mcp-remote`](https://www.npmjs.com/package/mcp-remote), pinned to an exact version in [`.mcp.json`](.mcp.json). Your agent starts it with `npx`, which downloads that version from the npm registry the first time. The plugin needs Node.js 24.15 or later. `mcp-remote` talks to your agent over stdio and forwards each request to the Snowplow MCP server, where the Snowplow tools run.

The skills in [`skills/`](skills/) are Markdown instructions for the agent, and don't run anything on their own.

## What the plugin connects to

The plugin connects to the Snowplow MCP server, `https://console.snowplowanalytics.com/api/agent/mcp`, over HTTPS. Snowplow operates it. It gives the agent the same tools as the Snowplow Assistant in Console: schemas, event specifications, tracking plans, source applications, pipelines and their metrics, failed events, enrichments, data quality alerts, destinations, Signals, and documentation search.

The first time your agent connects to the server, `mcp-remote` opens your browser so you can log in to Console with OAuth. It receives the login redirect at `http://localhost:3334`, listening on `127.0.0.1` only. The client ID in `.mcp.json` is public and has no secret. The agent can see and change only what your Console account can.

## What the skills can run and connect to

Your agent asks for your approval before each of these actions, as with any command, unless you've allowed it to act without asking.

- **Snowplow CLI and Snowtype**: `@snowplow/snowplow-cli` runs with `npx` at its latest version. `@snowplow/snowtype` also runs with `npx` at its latest version, except that the `implementation-guidance` skill uses the version installed in your project when there is one, and upgrades it if it's older than 0.21.0. Both call the Snowplow Console API.
- **Tracking code**: the Snowplow tracker for your platform, installed with your project's package manager or loaded from the jsDelivr CDN. It sends events to your own Collector or Snowplow Micro. During onboarding, when there is no app to work on, the agent creates a demo app with `npm create vite@latest`.
- **Snowplow Micro on your machine**: the `local-micro` skill includes Python scripts that write a Docker Compose file, send test events to Micro, and read the results back from it. Docker downloads the `snowplow/snowplow-micro` image from Docker Hub and runs it, with its port open on `127.0.0.1` only. When you give it an Iglu registry URL, Micro fetches your schemas from that registry. The scripts that call Micro need the `requests` package, which the agent installs from PyPI into a virtual environment.
- **Snowplow Signals**: the agent adds code to your app that calls the Signals API.
- **Neon**: during onboarding, when a trial account has no warehouse, the agent can create a free, temporary Postgres database on [Neon](https://neon.com), following the instructions it fetches from `neon.com`. It passes the connection to Snowplow to create a destination, and runs SQL on the database with `psql` or `curl`.
- **Other analytics tools**: the `existing-analytics` skill includes adapter templates and scripts, in JavaScript, FreeMarker, and PostHog's Hog language, and two JSON schemas. When you ask to send events from Segment, RudderStack, Amplitude, PostHog, Adobe, GA4, or Google Tag Manager to Snowplow, the agent adds an adapter to your app or to that tool's configuration. Server-side adapters run in that tool's cloud and forward the events it collects to your Collector. Some forward every event the tool receives, whatever the user's consent state, so the skill tells the agent to have you agree consent and privacy settings before production traffic.
- **Failed event recovery**: the `recover-failed-events` skill writes SQL that inserts repaired events into the events table in your warehouse, or into a staging table first. The agent runs it through a warehouse tool connected to your agent, or you run it yourself. For Athena and Databricks, two Python scripts in the skill build the `INSERT` statement from files on your machine; they use the standard library only and connect to nothing.
- **Other tools connected to your agent**: when available, the agent uses a browser automation tool to fill in Console and tag manager forms after you log in, and to test your app; a warehouse MCP server to run setup SQL and queries; and the MCP server of your analytics tool to read event names, or to create a destination or transformation there.
- **Snowplow documentation**: pages on `docs.snowplow.io`.

## Credentials

The plugin and its skills store these credentials on your machine:

- The Console OAuth tokens, which `mcp-remote` stores in `~/.mcp-auth` by default.
- The Snowplow CLI and Snowtype login, which their `login` command saves and both tools share.
- The Signals API credentials, which `snowplow-cli signals setup` writes to your project's `.env` file.
- The Neon database URL and identity assertion, which the agent writes to your project's `.env` file.
- The Iglu registry API key for a local Micro, which you add yourself to a `.env` file next to the Docker Compose file. The setup script prints what to put in it, and the `local-micro` skill tells the agent never to ask you for the key.

The skills tell the agent never to read or print the CLI login or `.env`, except for the Neon credentials, which the agent creates itself and uses for the steps above.

## Support and license

For help, contact [Snowplow Support](https://support.snowplow.io/). The plugin is licensed under the [Apache License 2.0](https://github.com/snowplow/skills/blob/main/LICENSE).
