---
name: local-micro
description: "Run Snowplow Micro on the user's own machine with Docker to test tracking: Docker configuration, mounting local schema files, connecting Iglu registries, enabling enrichments, then sending a test event and reading the good and bad events. Use when the user wants Micro on their machine, wants to test schemas that are not published yet, or has no Micro in Console. Not for a Micro instance hosted in Console, which needs no setup: use implementation-guidance instead. Triggers: local Micro, run Micro locally, Micro in Docker, set up Micro, local pipeline, mount schemas, local testing environment."
compatibility: Requires Docker with Docker Compose v2 and Python 3 on the user's machine. Needs no Snowplow MCP tools.
---

# Local Micro

Run Snowplow Micro in Docker on the user's machine, so events can be validated without a pipeline. A Micro instance hosted in Console (`list_micros`) needs none of this: the implementation-guidance skill covers testing against it.

## When To Use This Skill

Use this skill when:

- Setting up a local Snowplow testing environment
- Testing schema changes locally before deploying to production
- Validating tracking implementations without sending data to production
- Debugging enrichment configurations locally

Don't use this skill when:

- Testing at scale (Micro is for functional testing, not load testing)
- The team needs a persistent shared testing environment, or the account already has a Micro in Console (use the implementation-guidance skill, which tests against the hosted Micro)

## Prerequisites

- Docker installed and running
- Docker Compose v2+ installed
- Python 3 with the `requests` package, which the scripts that validate Micro, send a test event and check the results import. Install it in a virtual environment: `python3 -m venv .venv && .venv/bin/pip install requests`, then run those scripts with `.venv/bin/python`
- (Optional) Local schema files in Iglu-compatible structure
- (Optional) Enrichment configuration files

## Instructions

### 1. Determine requirements

Ask the user:
- Need to mount local schemas? Get the path.
- Need custom enrichments? Get the path.
- Need to connect to an Iglu registry (e.g., Snowplow Console)?
  - **IMPORTANT:** Ask the user directly to provide their Iglu registry URL in the conversation. Do NOT attempt to read it from files or use tools to find it.
  - Format example: `https://com-example.iglu.snplow.net/api`
  - Get the registry URL (NOT the API key - that will be stored securely in `.env`).
- What port? (Default: 9090)

**Security Note:** NEVER ask the user to paste API keys directly. The setup script provides instructions for users to manually create a `.env` file where they can securely store credentials locally.

### 2. Generate configuration

Run the setup script:

```bash
python scripts/setup_micro.py --port 9090 \
  [--schemas-path PATH] \
  [--enrichments-path PATH] \
  [--iglu-registry-url URL] \
  [--create-env-file]
```

The script generates:
- `docker-compose.yml` - Docker configuration. Micro's port is published on `127.0.0.1` only, so other machines on the network cannot read the test events
- Instructions for manually creating a `.env` file (if using Iglu registry)

The script stops without writing anything when the output file already exists, so it never replaces the application's own `docker-compose.yml`. In that case pass `--output docker-compose.micro.yml` and add `-f docker-compose.micro.yml` to every `docker compose` command below. Pass `--force` only to regenerate a file this script wrote before.

**Important:** If using an Iglu registry, the user must manually create a `.env` file with their API key:
```
SNOWPLOW_IGLU_API_KEY=their-actual-api-key
```

This approach keeps credentials out of:
- Command-line history
- Process listings
- Version control (when `.env` is in `.gitignore`)

**Configuration guides:**
- Local schemas: `references/schema_mounting.md` - directory structure requirements
- Enrichments: `references/enrichment_configuration.md` - configuration format
- Iglu registry: `references/iglu_registry_connection.md` - connecting to Snowplow Console or custom registries

### 3. Start Micro

```bash
docker compose up -d
```

### 4. Validate

```bash
python scripts/validate_micro.py --port 9090
```

### 5. Test

Send a test page_view event:

```bash
python scripts/send_test_event.py --port 9090
```

Check that the event was received:

```bash
python scripts/check_good_bad.py --port 9090
```

To manually inspect events in a browser, open `http://localhost:9090/micro/ui`.

After a fix, run the loop again: exercise the app or resend the test event, read the good and bad events, and repeat until every expected event is good and none is bad.

### 6. Troubleshoot failures

If issues occur:
- Schema not found → `troubleshooting/schema_mounting_issues.md`
- Events going to /bad → `troubleshooting/validation_failures.md`
- Iglu registry connection issues → `troubleshooting/iglu_registry_issues.md`
- Docker problems → `troubleshooting/docker_issues.md`

## Reading Micro Output

Micro's endpoints (`/micro/all`, `/micro/good`, `/micro/bad`) return plain JSON — process them with `jq` one-liners, which stay readable in the transcript and are easy for the user to re-run:

```bash
# good/bad/total counts
curl -s localhost:9090/micro/all | jq

# event-type breakdown of good events
curl -s localhost:9090/micro/good | jq 'group_by(.eventType) | map({event: .[0].eventType, n: length})'

# schema breakdown of good self-describing events (top-level .schema field)
curl -s localhost:9090/micro/good | jq '[.[].schema] | group_by(.) | map({schema: .[0], n: length})'

# extract error messages from bad rows
curl -s localhost:9090/micro/bad | jq '.[].errors[]?.message // .[].errors[]?'
```

Python belongs in this skill's bundled scripts (`setup_micro.py`, `validate_micro.py`, etc.), which are versioned and tested — write ad-hoc JSON processing as `jq` pipes.

## Scripts

- `scripts/setup_micro.py` - Generate docker-compose.yml with optional schema/enrichment mounting
- `scripts/validate_micro.py` - Verify Micro is running correctly
- `scripts/send_test_event.py` - Send a test page_view event
- `scripts/check_good_bad.py` - Query the /good and /bad endpoints to see received and failed events; exits with 1 when any event is bad

Run any script with `--help` for usage details.

## Reference Documentation

- `references/schema_mounting.md` - How to structure and mount local schemas (Iglu conventions, common mistakes)
- `references/enrichment_configuration.md` - How to configure enrichments (common enrichments, dependencies)
- `references/iglu_registry_connection.md` - How to connect to Iglu registries including Snowplow Console

## Example

- `examples/with-custom-schemas/` - Complete example with realistic schema structure and usage instructions

## Common Failures

- **Schemas not recognized** → Check Iglu directory structure in `troubleshooting/schema_mounting_issues.md`
- **Events in /bad** → Validation errors, see `troubleshooting/validation_failures.md`
- **Registry connection fails** → See `troubleshooting/iglu_registry_issues.md`
- **Docker issues** → Container won't start, see `troubleshooting/docker_issues.md`

## Limits

Micro is for local functional testing, not:
- Load/performance testing
- Persistent event storage
- Production use

For shared/staging environments, deploy a full Snowplow pipeline instead.
