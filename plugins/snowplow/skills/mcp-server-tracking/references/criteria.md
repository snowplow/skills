# Example criteria for an MCP server tracking plan

Criteria for the tracking plan's description, in the format the tracking-design skill describes. They come from one MCP server's usage analysis and are written to be adapted: keep the ones that fit, and set every threshold, window and grouping with the user. Each one is computed from the events and entities in `tracking-design.md`.

## Criteria

- Tool call: one `tool_called` event. Data: `tool_called`, `tool`.
- Active account: an organization with at least one tool call in the period. Data: `organization`, `tool_called`.
- Adoption status: an account is new in the period of its first tool call, active while it keeps calling, and lapsed after `{{LAPSE_DAYS}}` days without a call. Data: `organization`, `tool_called`.
- Write call: a tool call whose tool operation is `write`. A successful write is a write call with outcome `succeeded`. Data: `tool`, `tool_called`.
- Failed call: a call whose outcome is not `succeeded`. Denied and invalid-argument calls are counted apart from server failures. Data: `tool_called`.
- Activity stage: what a call was for, derived from the resource it acted on and the tool operation, in the order of a customer's journey: `{{STAGES}}` (for example explore, diagnose, design, set up). An account's depth is the furthest stage it reached. Data: `tool`, `resource`.
- Client family: client names grouped into products, because each client announces its own name and versions (for example several names of one coding agent are one family). The grouping rule is `{{CLIENT_FAMILIES}}`, and a name it does not match stays as the client announced it. Data: `mcp_client`.
- Client type: whether the client can run commands on the user's machine or only chats. The rule is `{{CLIENT_TYPES}}`, and a name it does not match is other. Data: `mcp_client`.
- Callers per account: distinct requesters of an organization in the period, in bands such as 1, 2 to 3, 4 or more. A requester is a person or an API key: count them apart by `credential_type` when the question is about people. Data: `requester`, `organization`.
- Time to first write: time from an account's first tool call to its first successful write. Data: `organization`, `tool`, `tool_called`.
- Session: the calls that share one connection id, in order. Sessions on the stateless protocol revision are read apart. Data: `mcp_connection`, `tool_called`.
- Session pattern: the ordered tools of a session, and the tool called just before and after each call. Data: `mcp_connection`, `tool`.
- Wait: median and slow-end call duration per tool. Data: `tool_called`.
- Connected but never called: a connection with a `client_connected` event and no tool call. Data: `client_connected`, `mcp_connection`, `tool_called`.
- Reported problem: a `feedback_sent` event, by kind and impact. Data: `feedback_sent`.

## Criteria that need data from outside this plan

- Internal and test accounts: which organizations are the server owner's own staff or tests, to exclude from every figure. Data: the user's account records.
- Account segment and plan: trial, paying, size or industry of an organization. Data: the user's account records, joined on the organization id.
- Eligible accounts: accounts that could use the server, to measure penetration. Data: the user's product usage or account records.
- Intent and task success: what the user asked for and whether it was done. Data: none of the events record prompts or results, by design.
