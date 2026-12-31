# Tracking design for an MCP server

This document explains a tracking design for a remote MCP server: what it records, why each piece is there, and where it stops being reliable. The data structures, the tracking plan and the source application in `references/schemas/` implement it.

## What the design answers

The design is built to answer four questions about the server:

- Who uses it: which accounts, which callers, and through which client applications.
- What they do with it: which tools they call, whether those tools read or change state, and which resources they touch.
- How well it works for them: how each call ended and how long the caller waited.
- How the work hangs together: which calls belong to the same session, in what order.

It deliberately does not answer what the user asked the model or what the tools returned. That is covered under Privacy below.

## One event per tool call, emitted at the boundary

Every tool call that runs produces exactly one `tool_called` event. The event is emitted in one place: the server boundary that wraps every tool before it is registered with the MCP server. No tool emits it from inside its own code.

This has three consequences:

- A new tool is measured from the moment it is registered, without anyone remembering to add tracking to it.
- Every tool is measured the same way, so the duration and the outcome mean the same thing for every tool.
- The wrapper sees the call from the caller's side: it starts the clock when the call arrives and stops it when the answer goes back, and it knows whether the tool threw, why, and whether the arguments were rejected.

To make this work, each tool declares two facts about itself alongside its definition: whether it reads or changes state, and which kinds of resource it acts on and which service serves each. The wrapper reads those declarations; the tool itself contributes nothing at call time.

A tool that has an event of its own to send, such as the feedback tool described below, sends it itself, in addition to the `tool_called` event the boundary sends for it.

## The connection event

`client_connected` is sent once when an MCP client finishes the protocol handshake, before it has asked for anything. It carries no fields of its own; everything it says is in its entities: who connected, with which client, on which connection.

It answers how many clients connect, including the ones that connect and never call a tool.

It is only sent on protocol revisions that open with a handshake. The stateless revision 2026-07-28 has no handshake, so there is no moment to send it, and clients on that revision never produce it.

## The feedback event

`feedback_sent` is optional. It belongs to a server that offers the client's agent a tool to report a problem with the server or its tools, or to pass on something the user asked it to report. The server tells the agent, in its instructions and in the tool description, when to use it.

Its fields:

- `kind`: what the report is about: `broken`, `missing`, `confusing`, `idea` or `other`.
- `impact`: what the problem did to the task: `blocked`, `worked_around`, `friction` or `none`.
- `source`: whether the agent reported on its own (`agent`) or the user asked it to (`user`).
- `message`: what was attempted, what was expected and what happened, in the agent's words.
- `task`: an anonymised paraphrase of what the user asked the agent to do.
- `suggestion`: the one change the agent thinks would have prevented the problem.
- `tool_name`: the tool the report is about.

This is the one event that carries free text. The agent writes it, the tool should strip anything that looks like a secret before sending it, and the length limits on each field keep it short.

## The tool call event

`tool_called` has three fields.

- `surface`: where the call came through: `mcp` for the MCP server.
- `outcome`: how the call ended for the caller who made it.
- `duration_ms`: how long the caller waited for the tool to return, in milliseconds.

### Outcome values

- `succeeded`: the tool returned a result that is not marked as an error.
- `denied`: the backend the tool called refused the caller's credentials or permissions (an authentication or authorization error).
- `failed`: the tool threw, or returned a result marked as an error (`isError: true`), for any other reason.
- `invalid_arguments`: the tool rejected the arguments the client sent, before running. This tells a client that keeps sending malformed calls apart from a tool that is broken.
- `cancelled`: allowed by the schema for a call the caller abandoned. A server only emits it if it can tell a cancelled call apart from a failed one.

The outcome describes the call from the caller's side. A tool that returns a result describing a business failure (for example, a validation report listing problems) still `succeeded`, because the call did what it was asked.

## Entities

Each event carries entities that describe its context. Which ones are attached, and how many, is fixed in each event specification of the tracking plan.

### `organization`

The account the call acted on, resolved from the verified credential.

- `id`: the account id.

Answers which accounts use the server. Only meaningful when callers sign in; a server that does not know the account drops this entity.

### `requester`

Who made the call, resolved from the verified credential.

- `id`: the user's id when they signed in as a person, or the API key's id when the call used an API key.
- `credential_type`: `oauth` or `api-key`.

Answers how many distinct callers there are and how they authenticate. An API key is not a person: counting requesters counts people and keys together, and `credential_type` tells them apart.

### `mcp_client`

The client application driving the server, as it announced itself.

- `name`: the client application name, such as the editor or agent harness the person works in.
- `version`: the client version.
- `declared_protocol_version`: the highest MCP revision the client says it supports. This can differ from the revision the connection actually runs on.
- `extensions`: the MCP extensions the client declared.

Answers which clients and versions call the server, and how ready they are for newer protocol revisions.

Client names are self-declared. The server records exactly what the client announced and does not normalize it. The same product can appear under several names, a name can carry extra text added by a proxy or bridge in between, and nothing stops a client from announcing any name it likes. Group and clean names at analysis time.

### `mcp_connection`

The connection the call arrived on.

- `id`: the session id (see Sessions below).
- `protocol_version`: the MCP revision the connection runs on.
- `capabilities`: the capabilities the client declared, such as sampling or elicitation.

Answers which calls belong together, and which protocol revisions and capabilities are in use.

### `tool`

The tool that ran.

- `name`: the tool name as advertised to clients.
- `operation`: `read` or `write`, from the tool's own declaration.

Answers which tools are used and how much of the usage changes state.

### `resource`

A resource the call acted on, and the service that served it. A call can carry several, at least one.

- `type`: the kind of resource, from a fixed list that matches the server's own domain.
- `service`: the service or backend that served it, from a fixed list.
- `id`: the identifier of the specific resource, when the call acted on one. Absent for list and search calls.

Answers which parts of the product the server is used for, and which specific items were read or changed. The `id` comes from the tool argument that names the resource, or, for a tool that creates one, from the id the tool returned. That id travels only in the event; it is never added to the answer the client sees.

## Privacy

No prompt, no tool argument and no tool result is captured. The design records that a call happened, to which tool, on which kind of resource, for whom and how it ended, never what was asked or answered.

There are two narrow exceptions, both deliberate:

- The resource `id`, which is an identifier of an item in the server's own system, not content.
- The free text in `feedback_sent`, written by the agent on purpose to be read by the team running the server, with secrets stripped and lengths capped.

The reason is that tool arguments and results routinely carry customer data, credentials and business content the server has no right to copy into an analytics pipeline. Leaving them out entirely is simpler and safer than trying to filter them.

## Sessions

The `mcp_connection` id is what groups calls into a session. How it is set depends on the protocol revision the client uses. The design starts from the stateless revision 2026-07-28, the current one.

### Revision 2026-07-28

Revision 2026-07-28 is stateless: there is no handshake and no session header. Each request describes itself, and the client identity, the revision and the declared capabilities arrive in the request's own metadata. `mcp_client` and `mcp_connection` are filled from that metadata. When a request carries none, the call has no connection entity and therefore no session.

To still group calls, the server offers every tool an extra optional `session_id` argument, and appends a `session_id: <id>` line to every result, including failed ones. The model running in the client is expected to read that line and pass the same id back on its next call. The server strips the argument before the tool runs, so no tool ever sees it. If a tool already takes an argument with that name, the tracking argument needs another name, so the tool keeps its own input. The id is bound to the caller (it includes a short digest of the requester), so an id sent by a different caller is not accepted.

When a call arrives without a valid id, the server mints a new one. That is why sessions on this revision are not fully reliable: they depend on the model passing the id back every time. If it forgets once, the work is split into two sessions; if it never does, every call becomes a session of its own. On this revision, session counts can be too high, and calls per session and sequences too short.

### Earlier revisions, with a handshake

If the server also serves the earlier revisions that open with an `initialize` handshake, as the official TypeScript SDK does on the same endpoint, the session id comes from the protocol instead: the server issues it on the handshake response and the client sends it back on every request in the `Mcp-Session-Id` header. The server can encode in it what the client announced during the handshake (its name, version, declared revision and capabilities), and fill `mcp_client` and `mcp_connection` from it on each tool call without keeping any state. These sessions are reliable, so read them separately from sessions on 2026-07-28.

## Where the design stops

- Requests refused before any tool runs (for example a bad or expired token) produce no event. Measure those from the server's own logs or traces.
- A connection that never calls a tool produces only `client_connected`, and only on handshake revisions.
- The design records what the client did, not why. Questions about intent need the user, not the events.
