---
name: mcp-server-tracking
description: "Example tracking design and data model for tracking the usage of the user's own MCP server with Snowplow: one event per tool call, one per client connection, an optional feedback event, the entities they carry, and SQL that turns the events into tool calls and sessions. Reference material that tracking-design loads to design the tracking, implementation-guidance loads to instrument the server and data-modeling loads to model the events; they own the workflow. Not for tracking anything other than an MCP server: use tracking-design and implementation-guidance alone. Triggers: MCP server tracking design, MCP tool call events, MCP client connection events, MCP sessions data model."
compatibility: Requires Node.js for the mcp-remote connector and OAuth-based access to Snowplow Console.
---

# Track an MCP server

This skill is an appendix to the tracking-design, implementation-guidance and data-modeling skills. It covers one use case, tracking the usage of the user's own remote MCP server, with an example tracking design to base the definitions on and an example data model for the events. It owns no workflow: tracking-design creates, versions and publishes the data structures and the tracking plan, implementation-guidance instruments the server, tests the events and releases them to production, and data-modeling builds and queries the data model. The skill that loaded this one stays in charge, and this one only supplies the example for the step it is on.

## When this applies

The user runs their own MCP server and wants to know who uses it, through which clients, which tools are called, whether those calls read or change state, how they end, how long callers wait, and which calls belong to the same session. The design deliberately records no prompt, argument or result: it answers what happened, never what was asked or answered.

## The example design

- **`tool_called`**: one event per tool call that runs, sent at the server boundary. It holds `surface`, `outcome` (`succeeded`, `denied`, `failed`, `invalid_arguments`, `cancelled`) and `duration_ms`.
- **`client_connected`**: one event when an MCP client finishes the protocol handshake, with no fields of its own. It counts clients, including those that never call a tool.
- **`feedback_sent`**: optional, sent by a tool the server offers the client's agent to report a problem or pass on what the user asked it to.

The entities, and what each answers:

- `organization`: which account the call acted on.
- `requester`: who made the call, a person or an API key.
- `mcp_client`: which client application and version, and which protocol revision it declares.
- `mcp_connection`: which connection, and so which session, the call belongs to, with the revision and capabilities in use.
- `tool`: which tool ran, and whether it reads or writes.
- `resource`: what the call acted on, and which service served it.

References:

- `references/tracking-design.md`: every event, entity and field, the outcome values, privacy, how sessions work on each protocol revision, and where the design stops.
- `references/schemas/`: the data structures (`data-structures/VENDOR/`, every schema at `1-0-0`), the tracking plan with its three event specifications (`data-products/mcp-server.yaml`, each at version `0`) and the source application (`data-products/source-apps/source-application.yaml`). The user's own values are `{{...}}` placeholders.
- `references/criteria.md`: example criteria for the tracking plan's description, generic enough to adapt.
- `references/data-model/`: the example data model and how to set it up.

## Workflow Phases

### Phase 1: Adapt the example design

Read `references/tracking-design.md`, then settle these decisions with the user:

1. **Vendor.** Every data structure goes under the user's own Iglu vendor.
2. **Whether callers sign in.** When every request carries a verified identity, and the server knows both the account and the caller, keep `organization` and `requester`, set the format of each `id` to the ids the server really has, and the values of `credential_type` to the kinds of credential it accepts: the references expect UUIDs, and OAuth tokens or API keys. Otherwise drop both, from the data structures and from every event specification, and define with the user a host identifiers entity from what their host actually sends on a request, such as a user or conversation identifier. There is no template for it: use only identifiers the host really sends, agree what each one means, and check that the host's terms and the user's privacy policy allow each one.
3. **Resource types and services.** Replace the `{{RESOURCE_TYPE}}` and `{{SERVICE}}` placeholders in `resource` with one value per kind of thing the user's tools read or change, and one per service that serves them. Every tool maps to at least one resource, because the Tool Called event specification requires one.
4. **The longest call.** Set the `maximum` of `duration_ms` in `tool_called` to the timeout of the user's tools, because a call that runs longer fails validation and is lost from every report. When the tools have no timeout, remove the `maximum`. The reference's ten minutes is one server's value.
5. **The feedback event.** Keep `feedback_sent` and its event specification only if the server offers that feedback tool. Otherwise drop both. When it is kept, `{{TEAM_NAME}}` is the team that receives the reports, and the trigger names the user's own feedback tool instead of `send_feedback`.
6. **Criteria.** Start from `references/criteria.md`: keep the criteria that fit, set the thresholds, windows and groupings with the user, and write them into the tracking plan's description as the tracking-design skill describes.
7. **The user's own values.** The app ids, the owner, and the names and descriptions of the tracking plan and source application are the user's. Every `*_UUID` placeholder is a new UUID.

### Phase 2: Create the definitions

Load the tracking-design skill to create the definitions from these references. It decides whether they are managed from Console or as code, presents the design for confirmation, and creates or publishes it.

### Phase 3: Instrument the server

Load the implementation-guidance skill to instrument the server and ship the tracking. Hold the instrumentation to the three rules that are specific to an MCP server:

- Emit `tool_called` in one place, at the server boundary that wraps every tool, never inside a tool. A tool with an event of its own, such as `feedback_sent`, sends that event in addition. The MCP SDK rejects arguments that fail a tool's input schema before the boundary sees the call, so register each tool with a schema the SDK only advertises and validate the arguments inside the boundary: the rejected call is then recorded as `invalid_arguments` and answered with the error the SDK would have given. Never patch the SDK's internals to catch it.
- Send no prompt, no tool argument and no tool result in any event. The resource `id` and the free text of `feedback_sent` are the only exceptions.
- Send `client_connected` only on protocol revisions that open with a handshake.

### Phase 4: Model the events

The official route to a flattened view of the events and a semantic model is the autogenerated data model: load the data-modeling skill. The example in `references/data-model/` adds what that view does not give: one row per tool call with its place in the session and the tools called just before and after it (`mcp_tool_calls.sql`), and one row per session with its tool sequence and outcomes (`mcp_sessions.sql`). `references/data-model/data-model.md` explains the placeholders, the columns and the criteria the two models answer. The SQL is written for Snowflake.

## Important Notes

- **Never fill `organization` or `requester` with values the server did not verify.**
- **Outside the decisions in Phase 1, keep the references as they are**: field names, types, descriptions, limits, required lists and cardinalities.
- **Client names are self-declared.** The server records what the client announced, without normalizing it; group and clean names at analysis time.
- **Sessions on the stateless revision run high in count and short in length.** They depend on the model passing the session id back on every call; read them separately from sessions on handshake revisions.
- **Requests refused before any tool runs produce no event.** Measure those from the server's own logs or traces.

## Tools

- `create_autogenerated_data_model`: the official flattened view of the tracking plan's events
- `get_semantic_model`: the semantic model of that view, for BI and AI tools
