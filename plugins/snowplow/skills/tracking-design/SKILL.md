---
name: tracking-design
description: "Design event tracking schemas, entities, and event specifications following Snowplow conventions. Use when the user wants to track new events or user actions, decide what to capture for a user action in their product, create or version schemas, name events and event specifications, or design their tracking plan, including the business questions the tracking must answer. Use this skill whenever a user mentions schemas, event design, or instrumentation planning, even if they don't explicitly say \"tracking plan.\" Not for writing tracker code: use implementation-guidance instead. To track the user's own MCP server, this skill loads mcp-server-tracking for an example design. Triggers: schema design, tracking plan, event spec, what should my tracking answer, business questions, tracking criteria, Iglu, entities, data product, what should I track, design tracking for, event naming, schema version bump, SchemaVer."
compatibility: Requires Node.js for the mcp-remote connector and OAuth-based access to Snowplow Console.
---

# Tracking Design

Tracking design defines what events to track, what data to include, and how to structure it using Snowplow's schema and event specification system. Help the user produce a well-designed, maintainable, and scalable tracking setup that follows Snowplow conventions.

How tracking design is represented in the warehouse:

- Event schemas are columns in the events table pre-fixed with `unstruct_event_`.
- Entity schemas are columns in the events table pre-fixed with `context_`.
- Event specifications can be identified from the `context_com_snowplowanalytics_snowplow_event_specification` column, which contains event specification and tracking plan metadata (id and name).

Design for the data model that follows. From the tracking plan, Console generates the SQL of a view over its events and a semantic model for BI and AI tools, which the user's own agent and warehouse connection deploy (the data-modeling skill). Snowplow never connects to the warehouse. That view is how the design is validated, by checking that it answers the plan's criteria, and how it evolves, because a criterion it cannot answer is the next change to the design. Keep it in mind in every phase; mention it to the user only when it helps.

It is important you never create schemas or event specifications without explicit user confirmation. Always present your design proposal first, then ask "Does this look correct? I'll create these schemas and event specification once you confirm." Only proceed with API calls after receiving confirmation.

## Workflow Phases

### Phase 1: Context Loading

- List existing schemas and tracking plans using the list_schemas and list_tracking_plans tools to understand the current state of the customer's tracking setup.
- If working within a specific tracking plan, use get_tracking_plan to fetch the plan details along with all its event specs. Otherwise, use list_event_specifications (with the optional dataProductId filter to scope to a specific plan if known).
- If the tracking plan's description has a criteria section (see **Criteria** below), read it: every change must keep those criteria answerable.
- If the tracking plan has source applications, fetch them with get_source_app — their entities are inherited by every event spec and don't need to be added per-spec. They cover tracker, plugin and enriched entities only; custom entities still go on each event spec (see Source Application Entity Inheritance below).
- Understand the customer's current tracking setup
- If the user references a Console data-structure URL (`/data-structures/<hash>`), resolve it with get_data_structure_by_hash to identify which schema they mean.
- Search Iglu Central for relevant public schemas for common use cases
- Decide whether the definitions are managed from Console or as code (see **Two Ways to Manage Tracking** below) before you create anything
- If the user is tracking the usage of their own MCP server, load the mcp-server-tracking skill: it has an example design to adapt, and this workflow creates the definitions from it

### Phase 2: Intent Gathering

Start from what the user wants to answer, before any event:

1. Ask which questions the tracking must answer, in the user's own words, such as "which accounts stopped using the feature" or "how long until a new user first buys". When the plan already has criteria, show them and ask only what changes. When the user already reports on or models this data, in dashboards, data models or semantic views, ask where those definitions live and read them if you can reach them: they are the criteria, and a criterion that contradicts a definition in use gives the team two answers to the same question.
2. Suggest questions the user has not named, from the kind of product and from what the code shows the tracking can answer: adoption (how many accounts or users start, keep going, stop), usage (which features, in which order, how far into a journey), quality (what fails, for whom) and business (which segment, plan or channel). Present each as a suggestion the user keeps or drops, and keep only the ones the user keeps.
3. Turn each kept question into a criterion (see **Criteria** below). Take criteria the user states, and the definitions already in use, as they are, and infer only the ones that exist nowhere, such as a definition of "drop off" when they ask where users drop off; show the inferred ones in the proposal so the user can correct them.

Then, for each event:

- What user action or system event triggers this?
- What entities (objects) are involved? (e.g., user, product, page, transaction)
- Are there existing schemas we should reuse?

### Phase 3: Design Reasoning

Apply Snowplow best practices:

- **Criteria first**: the design must answer every criterion that names data from this plan, from the view generated from it: every fact a criterion needs is a field of an event or entity in this plan. Capture dimensions, not answers: track the facts a definition is computed from (the action, its outcome, the objects involved, who did it, through what, and when), and define labels such as "active", "retained" or "journey stage" as criteria over those facts. Send a label in the event only when the application alone knows it at the moment of the event. A definition can then change without a new schema version, and questions nobody has asked yet can be answered from the same events.
- **Entity-first approach**: Model real-world objects as entities, events describe actions on those objects. Prefer placing information in entities rather than as properties directly on event schemas — information relevant to multiple events should always be in entities. Only use event properties for data that is truly specific to a single event and would never be reused elsewhere.
- **Naming conventions**:
  - **Tracking Plans**: Title Case describing business domain (e.g., "Ecommerce Checkout Flow", "Mobile App User Engagement")
  - **Event Specifications**: Verb-Noun Title Case describing the action (e.g., "Add To Cart", "User Signup", "Complete Checkout")
  - **Schemas**: snake_case for schema names (e.g., `add_to_cart`, `product`)
  - **Properties**: snake_case, and avoid redundant parent-type prefixes (e.g., use `id` not `product_id` inside a `product` entity)
- **Schema reuse**: Always check Iglu Central and existing organization schemas before creating new ones
- **Versioning**: Always create new schema versions, never edit published schemas
- **Cardinality**: Be explicit about optional (minCardinality: 0) vs required (minCardinality: 1+) entities
- **Property instructions**: When an event spec uses a schema with a discriminator field or shares a schema with other specs, suggest property instructions to restrict specific property values. Provide clear field-level guidance with examples for developers.

### Phase 4: Proposal Presentation

Present the complete design as a summary:

- Event name and description (when it triggers)
- Event schema structure with all properties
- **Property instructions** (which property values this event spec restricts, if applicable)
- Associated entities with cardinality rules and any entity-level property instructions
- JSON example showing what the complete tracked event looks like
- The criteria, each marked as answered by this design or as needing data from outside the tracking plan

### Phase 5: User Confirmation

Wait for explicit user approval before making any API calls.
Ask: "Does this look correct? I'll create these schemas and event specification once you confirm."

Never proceed with creation without confirmation.

### Phase 6: Execution

When following the as code way (see **Two Ways to Manage Tracking** below), write these definitions as files in the repository instead of making the calls below.

Execute API calls in the correct order:

1. Create any new schema versions needed (both event and entity schemas)
2. Create or select a tracking plan (if needed)
3. Write the criteria into the tracking plan's description: `create_tracking_plan` for a new plan, `edit_tracking_plan` for an existing one, or the description in the tracking plan file when following the as code way
4. Create the event specification with event schema AND all entities in a single call
5. Confirm completion with all Iglu URIs created
6. Check with `list_destinations` whether the pipeline loads into a warehouse or lake. If it does, offer to generate the data model and its semantic model now with the data-modeling skill, so the criteria can be checked against the view as soon as events arrive. If it does not, tell the user that the data-modeling skill does it once a destination exists. The user's agent deploys what is generated through its own warehouse connection, or the user adds it to their own dbt project or semantic layer.

Note: Event specifications include both the event schema and all entity schemas (tracked and enriched) in a single API call. There is no separate "add entity" step.

## Criteria

A criterion is one plain sentence that defines a term or a measure a question uses, and names the data it is computed from. Criteria live in the tracking plan's description, under their own heading, after one or two sentences on what the plan tracks. The description becomes the opening text of the semantic model generated from the plan, so an analyst or an agent querying the data reads the same definitions.

```
<What the plan tracks, in one or two sentences.>

Criteria
- <Term or measure>: <definition>. Data: <events, entities and fields it is computed from>.

Criteria that need data from outside this plan
- <Term or measure>: <definition>. Data: <what is missing and where it lives>.
```

- Define every term a question depends on: what counts as active, retained, failed, a session, a conversion.
- Thresholds and time windows are decisions: ask the user for them, and write them into the definition ("active: at least one action in the last 14 days").
- Group values that analysis needs grouped, such as several client or device names that are the same product, as a criterion, not as a field the tracker sends. New values keep appearing, so write the grouping as a rule that also says what happens to a value it does not match, and do not ask the user for a complete list of values.
- A criterion that needs data from another tracking plan, from the user's own systems or from no tracked event at all goes in the second section. Never promise an answer for it: the view generated from this plan cannot answer it alone.
- The description holds at most 4096 characters. When the criteria do not fit, first make each one shorter. If they still do not fit, keep them in this order and drop from the end: the ones the user stated, the others that add the most value, the inferred ones, the ones that need data from outside the plan.

For a worked set of criteria from one use case, see `references/criteria.md` in the mcp-server-tracking skill.

## Two Ways to Manage Tracking

A customer manages tracking definitions (data structures, tracking plans and event specifications) in one of two ways:

- **From Console**: the definitions live in the Snowplow account, edited in Console or with the tools in this skill, and the tracking code is written by hand, copied from the Console code snippets, or generated with Snowtype.
- **As code**: the definitions are files in the application's repository, Snowtype generates the tracking code from them, Snowplow CLI checks each change in pull requests, and the repository's CI/CD publishes them to Console.

Before creating any data structure, tracking plan or event specification, infer the way from what you can observe, in this order. The first point that settles it decides:

1. Where the existing definitions live: tracking definition files in the repository, or data structures, tracking plans or source applications that Console shows as locked or managed from a repository (`list_schemas` marks them `(locked)`; `get_tracking_plan` and `get_source_app` show their lock status).
2. Whether you work inside a repository with a shell that can run Snowplow CLI and Snowtype.
3. Whether the person asking is a developer, or a product, analytics or business user.
4. Whether several people commit to the repository, whether it builds in CI, and whether changes go through pull requests.

Do not stop to ask which way to follow. Say in one sentence which way you follow and why, mention the other way, and add that a customer can start from Console and move the tracking plan to a repository later: https://docs.snowplow.io/docs/event-studio/implement-tracking/#move-a-tracking-plan-to-your-repository

When the repository holds tracking definition files, or Console shows the definitions as locked or managed from a repository, follow the as code way and do not change those definitions in Console. When you cannot reach that repository, describe the file change for the user to make there.

When following the as code way:

- Write the definitions as files in the repository instead of creating them in Console. The design phases above still apply.
- Before proposing a Snowplow CLI or Snowtype command for the definition files, their checks or the CI/CD that publishes them, fetch the tutorial `/tutorials/tracking-as-code.md` with `fetch_documentation_page` and take every command and flag from it, not from memory. If that path no longer exists, find the tutorial with `fetch_documentation_index`. For other commands, such as `login`, `status`, `events send` or `setup`, run `snowplow-cli <command> --help` and take the flags from it, never from memory.
- When the repository's CI/CD publishes the definitions, which you can tell from its workflows, or Console shows them as locked, don't publish them to Console yourself. Tell the user to merge the change so the repository's CI/CD publishes it; you can read its workflows to tell them which merge publishes to development and which to production. If the user asks you to publish without going through CI/CD, first warn them that it can break the checks or leave the repository and Console out of sync, change how the events already being sent are validated, and overwrite changes from other people on the team. Publish only after they approve it explicitly. If no workflow publishes the definitions, publish them with the Snowplow CLI.
- For Snowtype generating code from those files, load the implementation-guidance skill.

Comparison of the two ways: https://docs.snowplow.io/docs/event-studio/implement-tracking/#compare-tracking-from-console-and-as-code and https://docs.snowplow.io/docs/event-studio/implement-tracking/#decide-when-to-manage-tracking-as-code. Tutorial: https://docs.snowplow.io/tutorials/tracking-as-code/introduction

## Source Application Entity Inheritance

A tracking plan can be linked to one or more source applications. Entities defined on a source application are **automatically inherited by every event specification in that tracking plan** — they do not need to be (and should not be) added to individual event specs. Users can exclude source applications from specific event specs if needed.

Source application entities are meant for entities that the tracker or its plugins attach automatically, and for enriched entities that the pipeline adds. Snowtype treats them as application context and generates no tracking code for them. A custom entity that the application code must attach belongs on each event spec that uses it, even when it is sent with every event: Snowtype generates code only for entities declared on the event spec, so a custom entity declared only on the source application is never sent. Don't declare an entity in both places, because Snowtype then warns about the overlap.

When designing event specs within a tracking plan that has source applications:

1. Use get_tracking_plan to see which source apps are linked and what entities they provide — these are listed under "Inherited tracked/enriched entities" in the tool output.
2. Use get_schema_properties on those entity Iglu URIs to understand what fields are already being captured.
3. Do not duplicate inherited entities on individual event specs. Add an entity to an event spec if it is specific to that event, or if it is a custom entity that the application code attaches.
4. When presenting a design proposal, call out which entities are inherited (and therefore automatic) vs. which are being added specifically to the event spec.

**Example**: If a source app defines `iglu:com.snowplowanalytics.mobile/application/jsonschema/1-0-0` as an inherited entity, you do not need to add it to any event spec in the plan — it will always be present on every event.

## Best Practices

- **Always search first**: Use search_iglu_central and list_schemas before creating new schemas. Reusing existing schemas ensures consistency and faster implementation.
- **Descriptive naming**: Event names should clearly indicate the action (e.g., "checkout_completed" not "checkout_done")
- **Required fields only**: Only mark fields as required if they're ALWAYS present in every occurrence
- **Entity granularity**: One entity type per schema (don't combine user + product in one schema)
- **Version bumps**: Snowplow uses SchemaVer (MAJOR-MINOR-PATCH). MAJOR for breaking changes (adding/removing required fields, changing field types, making optional fields required). Non-breaking changes (adding optional fields, changing field sizes, documentation updates) increment MINOR or PATCH.
- **Tracking plan design**: Each plan should have a clear purpose and scope around a business domain (e.g., "Ecommerce Checkout Flow", not "All User Events"). Assign designated ownership for data quality. Group related events that share a common domain. Design for reusability — avoid campaign-specific or overly narrow plans that limit sharing of schemas.
- **Single API call**: Create event specifications with event and all entities together - no separate add operations

## Event Granularity

When designing events, there are two valid approaches. Help the customer choose the right one:

**Grouped Actions**: A single schema captures multiple related action types via a discriminator property (e.g., a `product_action` schema with a `type` field for "view", "click", "add_to_cart"). Benefits: fewer schemas, simpler cross-action analysis. Requires strong governance to prevent the schema becoming a catch-all.

**Atomic Schemas**: A separate schema per distinct action (e.g., `view_product`, `add_to_cart`, `remove_from_cart`). Benefits: clarity, independent evolution, self-documenting. Trade-off: more schemas to manage.

**Recommendation**: If working within an existing tracking plan, follow the established pattern for consistency. Default to atomic schemas for clarity unless the customer has a clear family of closely related actions where grouped makes sense. Always ask the customer which approach they prefer when the choice is ambiguous.

### Property Instructions for Grouped Schemas

When using the **Grouped Actions** pattern, property instructions are essential for governance. Each event spec sharing the same schema MUST use property instructions to restrict its discriminator field to specific values. This ensures each event spec clearly defines which subset of the schema it represents.

Example: A `product_action` schema with a `type` discriminator:
- "Add To Cart" event spec → property instructions: `type` allowed values `[add_to_cart]`
- "Remove From Cart" event spec → property instructions: `type` allowed values `[remove_from_cart]`
- "View Product" event spec → property instructions: `type` allowed values `[view]`

Property instructions also apply to entity schemas. If a `product` entity has a `category` field, different event specs can restrict which categories are valid for their context.

When creating an event spec, check if the chosen event schema is already used by other event specs in the same tracking plan. If so:
1. Fetch the existing event specs to see their property instructions
2. Suggest property instructions for the new spec to differentiate it
3. If existing sibling specs lack property instructions, recommend adding them retroactively for governance

Also proactively suggest property instructions when:
- The schema has an obvious discriminator field (type, action, category, status)
- The user chooses the grouped actions pattern explicitly
- Multiple event specs in the same tracking plan reference the same schema

## Common Patterns

**E-commerce events**: Usually need product, user, and transaction entities. Snowplow's ecommerce schema in Iglu Central is a great reusable option.
**Media events**: Often need media content, media player, and user entities. Check Iglu Central for media schemas.
**User events**: Often need user, session, and page/screen entities.
**Content events**: Typically need content item, user, and page entities
**Form events**: Usually need form, user, and validation error entities. Snowplow's form schemas in Iglu Central can be reused.

## Terminology

If a user says "data product", interpret it as "tracking plan" — same concept, older name.

## Important Notes

- You can only CREATE schema versions, never edit existing ones
- Always validate snake_case naming before API calls
- SchemaVer format is MAJOR-MINOR-PATCH (e.g., "1-0-0")
- Iglu URIs follow format: iglu:vendor/name/format/version
- Property instructions help developers implement tracking correctly

## Tools

- `list_schemas` — existing schemas and their deployment status
- `get_schema_properties` — field names, types, and requirements for a schema
- `get_data_structure_by_hash` — resolve a Console `/data-structures/<hash>` URL to the schema it refers to
- `create_schema_version` — create a new schema version (event or entity; never edit published ones)
- `search_iglu_central` — search public schemas for reuse
- `list_tracking_plans` — tracking plans (formerly data products)
- `get_tracking_plan` — one plan with its event specs and inherited source-app entities
- `create_tracking_plan` — create a tracking plan
- `edit_tracking_plan` — edit a tracking plan's metadata (name, description, domain, access instructions) — only the fields you pass are changed
- `list_event_specifications` — list event specs (optional `dataProductId` filter)
- `get_event_specification` — full event spec details
- `create_event_specification` — create an event spec (event schema + all entities in one call)
- `update_event_specification` — update an existing event spec
- `get_event_spec_metrics` — event volume metrics for a spec
- `list_data_catalog` — tracked schemas and their relationships
- `search_data_catalog` — search the catalog by name, vendor, or description
- `list_source_apps` — source applications linked to tracking plans
- `list_destinations` — whether the pipeline loads into a warehouse or lake, before offering the data model
- `get_source_app` — source app details and the entities it provides
- `fetch_documentation_index` — find the tracking as code tutorial when its path has changed
- `fetch_documentation_page` — fetch the tracking as code tutorial before proposing Snowplow CLI or Snowtype commands for the definition files, their checks or CI/CD
