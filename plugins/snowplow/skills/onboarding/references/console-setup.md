# Stage 3 Create in Console

Everything runs through Snowplow MCP tools. Each step names the tool and the fields that matter. Use `get_schema_properties` on an Iglu URI when you need to confirm what a deployed schema contains.

## Order

1. Schemas. `list_schemas` first: when a schema with the same vendor and name exists, create its next version instead of `1-0-0`. Then `create_schema_version` per entity and event with `type: entity` or `type: event`, `vendor`, `name`, `version`, `description`, and the `schema` from Stage 2. The call validates the schema and deploys it to DEV.
2. Source app. `create_source_app` with `name`, `tracker` from the platform table in `references/instrumentation.md` (`javascript` for web), `appIds: ["<app-id>"]`. Add `trackedEntities` only for entities that the tracker or its plugins attach automatically. Entities listed here are inherited by every event spec in a plan linked to this source app, so never repeat them on the specs. Snowtype generates no code for them, so a custom entity sent with every event (a `user` entity, for example) goes on each event spec instead. The default design from Stage 2 has none.
3. Tracking plan. `create_tracking_plan` with `name`, `description` holding one sentence on what the plan tracks followed by the criteria from Stage 2, `sourceApplicationIds: ["<source-app-id>"]`. When Stage 1 recorded an existing plan, read it with `get_tracking_plan` and call `edit_tracking_plan` with its description, word for word, followed by the criteria from Stage 2 for terms it does not already define.
4. Event specifications. One `create_event_specification` per event with `name` in title case ("Checkout Completed"), a `description` that says when it fires, `eventSource` as the full Iglu URI with version, `trackingPlanId`, and `trackedEntities` for the entities specific to this event from the Stage 2 list, each with `source`, `minCardinality` (`1` when the event cannot happen without it, else `0`) and `maxCardinality`. Leave `eventInstructions` and entity `schema` out, they are for specs that share one schema with other specs.
5. Promote, see below.

App ID: lowercase, hyphenated, the product name (`acme-web`). The tracker config in Stage 4 uses the same value.

## Tracking as code

When Stage 1 decided the tracking definitions are managed as code, write the schemas, the source app, the tracking plan and its event specifications as files in the repository, as the tracking-design skill describes, instead of the calls above. Then publish them to development with the Snowplow CLI, so the Micro in Stage 5 validates against them, unless the repository's CI/CD publishes them, as Git-managed resources below describes. In that case Stage 5 waits until the merge has published them to development.

## Iglu URIs

`iglu:<vendor>/<name>/jsonschema/<version>`, for example `iglu:com.acme/product/jsonschema/1-0-0`. Specs and source apps need the full version.

## Promote

The pipeline validates against PROD schemas and published specs only. `promote_data_structure` with `target: PROD` for every schema, `publish_tracking_plan` with the plan id, asynchronous, then `get_tracking_plan` until every spec is `published`. Micro and the pipeline can take up to five minutes more to pick them up, do not wait for that. A trial runs it here. An existing customer runs it in Stage 6, after the Micro run, which validates DEV schemas and draft specs, and only once the user has reviewed and accepted the design. When the tracking definitions are managed as code, Promote publishes them to production with the Snowplow CLI, or, when the repository's CI/CD publishes them, the user merges the change that publishes to production.

## Git-managed resources

`snowplow-cli` manages data structures and tracking plans from a git repository, GitOps style. Resources managed that way are locked in Console, which is why some write tools refuse them. The CLI docs below cover it if the organization uses it or user asks about it. Don't publish resources that the repository's CI/CD publishes, which you can tell from its workflows, or that Console shows as locked, to Console yourself. Edit the repository's files and tell the user to merge the change so the repository's CI/CD publishes it; you can read its workflows to tell them which merge publishes to development and which to production. If the user asks you to publish without going through CI/CD, first warn them that it can break the checks or leave the repository and Console out of sync, change how the events already being sent are validated, and overwrite changes from other people on the team. Publish only after they approve it explicitly. If the repository holds the files but no workflow publishes them, edit the files and publish them with the Snowplow CLI.

## Docs

- [Data structures](https://docs.snowplow.io/docs/event-studio/data-structures.md)
- [Source applications](https://docs.snowplow.io/docs/event-studio/source-applications.md)
- [Tracking plans](https://docs.snowplow.io/docs/event-studio/tracking-plans.md)
- [Event specifications](https://docs.snowplow.io/docs/event-studio/tracking-plans/event-specifications.md)
- [CLI data structures](https://docs.snowplow.io/docs/api-reference/snowplow-cli/data-structures.md)
- [CLI tracking plans](https://docs.snowplow.io/docs/api-reference/snowplow-cli/tracking-plans.md)
