---
name: query-snowplow-data
description: "Teach and apply Snowplow-specific SQL query patterns against the atomic events table — unnesting and joining self-describing event and entity columns, event deduplication, bot filtering, timestamp selection, identity and session pitfalls, and page-ping engagement — for Snowflake, BigQuery, Databricks, and Redshift, including Iceberg and Delta tables loaded by the Lake Loader. Emits SQL in the dialect of the user's warehouse, or runs it when a warehouse tool is available. Use when the user writes or reviews SQL on Snowplow data that is already loaded. Not for events that fail before they load: use troubleshooting instead. Not for moving failed events back into the events table: use recover-failed-events instead. Not for designing schemas or entities: use tracking-design instead. Triggers: query snowplow data, snowplow SQL patterns, unnest entities, query atomic events, deduplicate snowplow events, filter bot events, snowplow warehouse query, once-off query."
compatibility: Works without the Snowplow MCP. With it, the destination and documentation tools find the warehouse and the current loader docs.
---

# Query Snowplow Data

Write and review SQL against Snowplow's atomic events table — reaching correctly into its
self-describing event and entity columns, and avoiding the recurring pitfalls (duplicates, bots,
the wrong timestamp, over/undercounted users and sessions, page-ping inflation) that make an
otherwise-correct-looking query return the wrong answer.

## When to use this skill

Use this skill when writing or reviewing a SQL query against Snowplow atomic data.

Don't use this skill when:

- Events are failing validation before they ever land in the warehouse — use `troubleshooting`.
- Failed events already sit in a warehouse failed-events table and need recovering into the good
  events table — use the `recover-failed-events` skill.
- The job is designing schemas or entities rather than querying data already collected — use
  `tracking-design`.
- The job is building or configuring dbt models — out of scope for this skill.

## Step 1 — find the warehouse

Find which warehouse holds the events. If the Snowplow MCP is available in this session, call
`list_destinations`; otherwise look at the project (dbt profiles, warehouse SDK dependencies). Confirm
the warehouse with the user in one question rather than assuming it.

## Step 2 — route on warehouse

| Warehouse | Where to go |
|---|---|
| `snowflake` | `references/dialect-snowflake.md` |
| `bigquery` | `references/dialect-bigquery.md` |
| `databricks` | `references/dialect-databricks.md` |
| `redshift` | `references/dialect-redshift.md` |
| `athena` | Athena is typically the failed-events diagnosis engine, not the analyst warehouse — check whether the user actually means failed events (→ the troubleshooting or recover-failed-events skill). For a genuine good-event query via Athena, fetch current docs at runtime. |
| Unknown | Ask which warehouse. |

## Step 3 — table format (Snowflake and Databricks only)

Determine whether the table is a native table or a Lake Loader table (Iceberg on Snowflake, Delta
on Databricks) before writing any entity access. If the Snowplow MCP is available in this
session, look up the pipeline's loader and destination with `list_destinations` and `get_destination`.
Otherwise ask the user once. If the table is Iceberg, the dialect
sheet's Iceberg section governs entity access. Catalog specifics (Hive Metastore, Polaris, AWS
Glue, Databricks Unity) are combinatorial — always a runtime docs lookup with the `fetch_documentation_index` and `fetch_documentation_page` tools,
never assumed.

## Step 4 — route by task

| Task | Where to go |
|---|---|
| Unnesting or joining entity/event columns | The dialect sheet from Step 2 |
| Duplicate rows or double-counting | `references/deduplication.md` |
| Excluding bot traffic | `references/bot-filtering.md` |
| Which timestamp to filter or order by | `references/timestamps.md` |
| Counting users or sessions | `references/identity-and-sessions.md` |
| Engagement or time-on-page | `references/page-pings-and-engagement.md` |
| A field whose history spans schema major versions (`_1` and `_2` columns or tables) | `references/schema-versions.md` |

## Step 5 — execute or hand off

If a warehouse query tool is live in the session, offer to run the SQL and iterate on the results.
Otherwise emit the SQL for the user to run themselves. Never substitute a raw HTTP call for a
missing warehouse tool.

## Prefer derived tables

If dbt-derived tables (users, sessions, page-views models) already exist in the warehouse, prefer
those for questions they answer — this skill is for querying atomic data directly, and dbt model
guidance is out of scope.

## Limits and alternatives

This skill teaches query patterns against atomic data, not data modeling — recurring dbt-style
models belong to a dbt project, not here. Behavioural bot thresholds (see
`references/bot-filtering.md`) are exploratory and agreed with the user per site, never encoded as
fixed rules. Loader and catalog mechanics change over time and by deployment, so those specifics
always come from a live documentation lookup (`fetch_documentation_index`, `fetch_documentation_page`) rather than this skill's own knowledge.

## Tools

All optional. The skill works without the Snowplow MCP.

- `list_destinations` — find the warehouse or lake the events load into
- `get_destination` — the loader and table format of one destination
- `fetch_documentation_index` — find the current loader and catalog documentation pages
- `fetch_documentation_page` — fetch those pages before relying on loader or catalog specifics
