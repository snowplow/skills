---
name: onboarding
description: >
  Guided Snowplow setup that demonstrates the value of the product end to end: create a demo
  app when there is no app to work on, plan what to track, implement the tracking, test that
  the events arrive, and query the collected data. Offer it when a user asks vaguely what the
  agent can do with Snowplow, where to start, or how to get going after signing up for a
  trial, and run it only when they accept or explicitly ask for the walk-through. Not for a
  specific task such as adding an event, designing a schema or fixing a tracker.
  Triggers: what can you do with snowplow, where do I start with snowplow, how do I get
  started with snowplow, I just signed up for snowplow, new to snowplow, help me with
  snowplow, snowplow trial, walk me through snowplow onboarding.
---

# snowplow-onboarding

Walk a developer from "I know nothing about Snowplow" to a first query over their own events. The main goal is to show the value of Snowplow, and demonstrate how easy it's to implement with the help of agents.

Assumptions: the Snowplow MCP bundled with this plugin is connected and the user is an admin of the organization. If the MCP or the skills are missing, `npx plugins add snowplow/skills` installs both. The machine has git, Node.js 24.15 or newer with npm and npx, and a browser for one login. Any platform with a Snowplow tracker is in scope. Snowtype generates typed code for ten of them, the rest call the tracker directly.

## Start

Offer the guided setup, start it only if the user says yes.

1. Describe it in plain words: the agent adds tracking to an existing app or creates a demo one, checks that the events arrive, and ends with a first query over the collected data. The onboarding is mostly hands off. On a trial the events load into a free temporary Postgres database the agent creates, an existing customer connects their own warehouse.
2. Ask whether to start. Proceed only after approval.

## Rules

1. Decide, do not ask. After the start question, trial or existing customer, pipeline, Micro, target app, vendor, what to track and how to design it all come from the MCP and the repo. State each decision in one line as you go and list them in the final summary, so the user can redirect. Wait for the user only where the agent cannot act or the choice is theirs: the existing analytics question in Stage 1 when the app already sends events to another analytics tool, the browser login in Stage 4, the app actions in Stage 5 when the agent cannot drive the app, the warehouse connection in Stage 6 when the user loads into their own warehouse, and the acceptance of the design before Promote for an existing customer. Show the design and wait only when the user explicitly asked to review before changes. When a tool needs a value that does not change the result, such as a name or an owner, make one up and move on.
2. Stop early when nothing downstream can work: the MCP is not authenticated, no pipeline is `ready`, or `list_micros` is empty. Say what to do and end. When only the Micro is missing, the `local-micro` skill can run one on the user's machine.
3. Credentials stay in a gitignored `.env` and never reach the model: do not ask for them, read them or print them. The only exception is the Neon database the agent creates in Stage 6.
4. Every path in this skill is relative to the project root, which Stage 1 sets. After each stage, update `docs/snowplow-onboarding.md` (template at the end). On entry, look for it in `docs/`, then in `snowplow-demo/docs/`: the directory that holds it is the project root. Resume from the first stage that is not done; a `TODO` stage is not done.
5. Tool names below are Snowplow MCP tools.

## Stages

Trial and existing customer differ in one step, Promote in `references/console-setup.md`, which moves the schemas to PROD and publishes the plan: a trial runs it in Stage 3, an existing customer in Stage 6, after the Micro run and once the user has accepted the design.

| # | Stage | Done when | Detail |
|---|---|---|---|
| 1 | Inventory | Trial or existing customer, project root, pipeline id, collector host, Micro endpoint, vendor, target app and platform recorded, and the existing analytics question answered when another analytics tool was found | `references/inventory.md` |
| 1b | Demo app | Only when Stage 1 found no app: the demo shop runs locally | `references/demo-app.md` |
| 2 | Design | A JSON Schema per entity and event in the progress file | The `tracking-design` skill, then `references/design.md` |
| 3 | Create in Console | Every schema, the source app, the plan and its specs created, ids recorded. Trial: Promote done | `references/console-setup.md` |
| 4 | Instrument | Tracker initialised, Snowtype code generated and wired, app builds | The `implementation-guidance` skill, then `references/instrumentation.md` |
| 5 | Verify | Every spec seen in Micro as a good event, no bad events for the app | `references/verify.md` |
| 6 | Destination | `list_destinations` shows an active destination, Promote done, tracker on the pipeline collector, one round of events sent | `references/destination.md` |
| 7 | Query | Generated view in the warehouse, three questions answered, one insight stated | `references/query.md` |

## Stage 1: Inventory

Follow `references/inventory.md`. The result of this step is trial or existing customer decided, and the project root, pipeline, collector host, Micro, vendor, target app and platform recorded in the progress file, or the run handed over to the `existing-analytics` skill because the app already tracks with another analytics tool and the user chose to reuse those events.

## Stage 1b: Demo app

Only when Stage 1 found no app. Follow `references/demo-app.md`. The result of this step is a demo shop in the project root, running locally and recorded as the target app.

## Stage 2: Design

Load the `tracking-design` skill, then follow `references/design.md`, which says how the onboarding uses it. The result of this step is a JSON Schema per entity and event, and the entities each event carries, written into the progress file.

## Stage 3: Create in Console

Follow `references/console-setup.md`. The result of this step is every schema, the source app, the tracking plan and its event specifications created in Console, or written as files in the repository and published when the tracking definitions are managed as code, with their ids in the progress file, and Promote done on a trial.

## Stage 4: Instrument

Load the `implementation-guidance` skill, then follow `references/instrumentation.md`, which says how the onboarding uses it. The result of this step is the implementation decided, Snowtype or direct tracker calls, and the tracking code integrated into the application, which builds and runs.

## Stage 5: Verify

Follow `references/verify.md`. The result of this step is every event specification seen in Micro as a good event and no bad events for the app.

## Stage 6: Destination

Follow `references/destination.md`. The result of this step is an active destination, the tracker pointed at the pipeline collector and one round of events sent to it.

## Stage 7: Query

Follow `references/query.md`. The result of this step is a view generated from the tracking plan in the warehouse, three questions answered from it, and one insight in plain words in the progress file.

## Final summary

Tell a story the user can follow by trying it, not a report of what was done. Plain words, no ids or tool names. In this order:

1. The app: its link or run command, what it does, and what to click, for example add a product and check out.
2. What happens as they click: Snowplow collects each action as an event, checks it against the schemas, and rejects wrong data before it reaches the database. For a web app, recommend the [Snowplow Inspector](https://docs.snowplow.io/docs/testing/snowplow-inspector.md) browser extension, which shows each event as it is sent.
3. What the data looks like: a few rows from the view.
4. The insight: the question, the answer, and the query behind it, so they can run it themselves.
5. Why they can trust it: the data is typed and validated when it is sent, not cleaned up later.

After the story, keep the rest short: the decisions the user may want to change, what went wrong, and the next steps. The next steps are the `TODO` rows of the progress file, if any, the ones `references/destination.md` lists for the free Postgres database, and up to three skills from Other skills below that fit what the user saw, each named with the request that starts it.

## Other skills

The onboarding loads two of these skills in every run, `tracking-design` in Stages 1 and 2 and `implementation-guidance` in Stage 4, and stays in charge of the run while it uses them. It hands over to the others, and names them all when the user asks what the agent can do with Snowplow. Each one starts from a request in the user's own words, so give the user an example request, not the skill name alone.

| Skill | Use it for | Where the onboarding hands over |
|---|---|---|
| `existing-analytics` | Sending the events another analytics tool already tracks to Snowplow, without retagging | Stage 1, when the app already tracks with another tool and the user chooses to reuse those events |
| `create-data-spec` | Turning a product spec, PRD or business goals into a data spec: KPIs, events, entities and identity | Stage 2, when the user wants the measurement agreed before any schema is designed |
| `tracking-design` | Designing and versioning schemas, entities, event specifications and tracking plans, including reusing Iglu Central schemas and designing from an existing data spec | Loaded in every run: Stage 1 to decide how the tracking definitions are managed, Stage 2 for the design rules. Hands over for anything beyond the first design |
| `implementation-guidance` | Writing tracker code or generating it with Snowtype, including server-side trackers and an app with no tracker yet, then testing it with a Micro in Console | Loaded in every run: Stage 4, for the tracker and Snowtype rules. Hands over for more events, another platform or a server-side tracker |
| `local-micro` | Running Micro on the user's machine with Docker, to test schemas that are not published yet | Stage 5, when the organization has no Micro in Console |
| `troubleshooting` | Finding why events fail or go missing, including diagnosing a failed event the user pastes | Stage 5, when bad events remain after one round of fixes, and any time later |
| `recover-failed-events` | Moving failed events that are already in the warehouse back into the events table | After Stage 6, when failed events were loaded and the user wants them back |
| `query-snowplow-data` | Writing SQL on the events table in Snowflake, BigQuery, Databricks or Redshift: unnesting entities, deduplicating, filtering bots, handling sessions | Stage 7, on Redshift and for questions beyond the generated view |
| `pipeline-infrastructure` | Reading the pipeline setup: collector, enrichments, throughput, loaders and Micro instances | Any stage, to inspect the pipeline without changing it |
| `console-operations` | Changing Console resources: enrichments, data quality alerts, source applications and tracking plans | After the onboarding, for example an email or Slack alert on failed events |
| `signals-setup` | Adding Snowplow Signals to the user's app for real-time attributes and personalization | After the onboarding, when the organization has Signals |
| `signals` | Managing existing Signals attribute groups, services, interventions and Agentic Context | After `signals-setup` |

## Progress file

Create `docs/snowplow-onboarding.md` in the user's repo on the first run and keep it current.

Status is one of:

- `done`: the stage reached its "Done when".
- `in progress`: the agent is working on it.
- `skipped`: the stage does not apply, the note says why.
- `TODO`: the stage waits on a step only the user can do, such as setting up the warehouse destination, or running the Stage 7 SQL when no warehouse MCP is connected. The note says what the user does next, so they can finish it later or resume the onboarding.

Example, a new trial customer with no app:

````markdown
# Snowplow onboarding

| Stage | Status | Notes |
|---|---|---|
| 1 Inventory | done | trial, org <id>, pipeline <id>, collector <host>, micro <url>, vendor com.acme |
| 1b Demo app | done | demo shop, Vite and TypeScript, `npm run dev` |
| 2 Design | done | entities product, order; events add_to_cart, checkout_completed |
| 3 Create | done | source app <id>, plan <id>, specs <ids> |
| 4 Instrument | done | tracker in src/tracking.ts, Snowtype out ./src/snowplow |
| 5 Verify | done | every spec seen in Micro as a good event, no bad events |
| 6 Destination | done | free Neon Postgres, project <id>, deleted on <date> unless claimed, destination <id> |
| 7 Query | done | view acme_web_events, 40% of sessions reached checkout, next: track product views |

## Design

Entity, com.acme/product 1-0-0:

```json
{ ... }
```

Event, com.acme/add_to_cart 1-0-0, carrying product, required:

```json
{ ... }
```
````

## Docs

- [Quickstart with your coding agent](https://docs.snowplow.io/docs/get-started/quickstart.md)
- [Free trial and its limits](https://docs.snowplow.io/docs/get-started/free-trial.md)
- [Tracking design best practice](https://docs.snowplow.io/docs/fundamentals/tracking-design-best-practice.md)
- [Snowplow MCP](https://docs.snowplow.io/docs/ai/snowplow-mcp.md)
- [Snowplow CLI](https://docs.snowplow.io/docs/api-reference/snowplow-cli.md)
- [Snowtype](https://docs.snowplow.io/docs/event-studio/implement-tracking.md)
