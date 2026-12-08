# Stage 6 Destination

Goals of this step:

- An active destination, so the pipeline loads events into a database the user owns.
- For an existing customer, the user's acceptance of the design, then Promote from `references/console-setup.md`.
- The tracker pointed at the pipeline collector instead of the Micro.
- One round of events sent, so Stage 7 has data to query.

Snowplow does not store events for you. Unlike a hosted analytics product, the pipeline collects, validates and enriches events and then loads them into a warehouse or lake the user owns: Snowflake, BigQuery, Databricks, Redshift, Postgres, or a lake. The data lives only there, and that is where Stage 7 queries it. Two Console objects make that happen: a connection, which holds the credentials, and a destination, which ties a pipeline to a connection and says which events to load.

Pick the first path that applies:

1. Stage 1 found a destination: go to Switch the tracker.
2. `list_connections` shows a ready connection labelled loader that no destination uses: `create_destination` on it, for enriched events.
3. Existing customer, or a trial user who asked for their own warehouse: Own warehouse.
4. Otherwise, a trial with no destination yet: Free Postgres.

## Free Postgres

Say in one line that the events load into a free Neon Postgres database, and that the user can ask for their own warehouse instead. Do not wait for an answer.

1. Create the database with the HTTP calls https://neon.com/auth.md describes, requesting Postgres only.
2. Save the database URL as `SNOWPLOW_DATABASE_URL` and the Neon identity assertion as `NEON_IDENTITY_ASSERTION` to `.env` and nowhere else. Record the Neon project id and its expiry date in the progress file.
3. Create the `atomic` schema in the database, with `psql`, or when it is missing, with `curl` as in the example below.
4. `create_postgres_destination` for the pipeline from Stage 1, then poll `list_destinations` until the destination is active.

SQL with `curl`, one statement per call, the result comes back as JSON:

```bash
set -a; . ./.env; set +a
host=$(echo "$SNOWPLOW_DATABASE_URL" | sed -E 's|.*@([^/:]+).*|\1|')
curl -s "https://$host/sql" \
  -H "Neon-Connection-String: $SNOWPLOW_DATABASE_URL" \
  -H "Content-Type: application/json" \
  -d '{"query": "CREATE SCHEMA IF NOT EXISTS atomic", "params": []}'
```

Next steps for the final summary: the database is temporary, Neon deletes it 72 hours after creation, on the recorded date, unless the user claims it with a Neon account. The agent can create the claim link when they ask, as the Neon page describes. Claiming changes the connection details of the database, so the destination needs the new ones to keep loading. A trial allows one warehouse or lake destination, so to connect their own warehouse the Postgres destination is deleted first.

## Own warehouse

The connection and the destination are created in Console, in one wizard at Destinations → Warehouses and lakes → Add destination. Two forks:

- A browser automation tool is available: the user logs in to Console, then the agent drives the wizard, picks the pipeline and the warehouse type, and leaves the credential fields to the user, since credentials never reach the model.
- No browser tool: ask the user to run the wizard, tell them what to prepare, and wait.

Either way, poll `list_destinations` every few minutes until the destination is active, usually within 5 to 10 minutes. When the user stops before that, mark Stage 6 `TODO` in the progress file, with a note saying where to add the destination in Console, and Stage 7 `TODO`, waiting on Stage 6.

What they need ready. Snowflake: account URL, region, a loader user with key pair authentication, role, warehouse, database. The Snowflake destination page provides the SQL. BigQuery: project and a service account with the documented roles. Databricks: host, catalog, token. Trial allows one warehouse or lake destination.

When a warehouse MCP is connected, run the setup SQL from the destination page through it and report what was created. The Console step still belongs to the user.

## Switch the tracker

Once the destination is active, only events sent after that get loaded, so then switch the tracker's collector host to the pipeline collector from Stage 1 and trigger the actions once more, the same way as in Stage 5, so Stage 7 has data. An existing customer first gets a summary of what the Micro validated in Stage 5, and the switch waits until they accept the design and Promote from `references/console-setup.md` has run. `get_destination` gives database, schema and the events table for Stage 7.

On a trial, some of the pipeline infrastructure is scaled down while no events come in, to save resources. The first events after a quiet period can take a minute or two to load, later ones arrive within seconds, and with a steady flow of events it does not happen. When events are missing, wait and check again before debugging. Do not mention the delay upfront, explain it to the user only if the events were actually late.

## Docs

- [Warehouses and lakes](https://docs.snowplow.io/docs/destinations/warehouses-lakes.md)
- [Snowflake destination](https://docs.snowplow.io/docs/destinations/warehouses-lakes/snowflake.md)
- [Claimable Neon database](https://neon.com/auth.md)
