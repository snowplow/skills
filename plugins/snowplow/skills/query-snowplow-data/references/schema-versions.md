# Querying across schema major versions

**The decision this doc helps you make:** how to query the full history of a field whose schema has
crossed a major version boundary — e.g. `product_id` surviving versions 1-0-0 → 1-0-1 → 2-0-0 —
without silently dropping every event written under the other major version.

## One field, several columns

Minor and patch schema bumps mutate the **same** warehouse column; only a **major** bump creates a
new one (exception: BigQuery Loader v1 / compatibility mode, below). So after a major bump,
`contexts_com_acme_product_1` and `contexts_com_acme_product_2` are both live history for the same
entity, and a query that reads only one of them silently misses every event validated against the
other.

## Self-describing events: COALESCE works

An event is one self-describing event, validated against exactly one schema version, so on any given
row at most one `unstruct_event_*` major-version column is populated. COALESCE across the versions
never has two non-NULL candidates to choose between — it simply picks whichever column this row's
schema version landed in:

```sql
SELECT COALESCE(
  unstruct_event_com_acme_checkout_1.order_id,
  unstruct_event_com_acme_checkout_2.order_id
) AS order_id
FROM atomic.events;
```

## Entities: read every version column

That guarantee does not hold for entities. One event can carry several instances of an entity, and
they can validate against different major versions, so `contexts_com_acme_product_1` and
`contexts_com_acme_product_2` can both be populated on the same row. A COALESCE of the two columns
keeps the first and silently drops every product in the second, and `[0]` on either drops all but
one instance.

Unnest each version column separately and `UNION ALL` the results, with aligned select lists:

```sql
SELECT e.event_id, p.product_id
FROM atomic.events e, UNNEST(e.contexts_com_acme_product_1) AS p
UNION ALL
SELECT e.event_id, p.product_id
FROM atomic.events e, UNNEST(e.contexts_com_acme_product_2) AS p;
```

That is the BigQuery form; use each dialect's own unnest (`LATERAL FLATTEN` on Snowflake,
`LATERAL VIEW explode` on Databricks). COALESCE of leaf fields is safe for an entity only when it is
attached at most once per event and never in two versions at once: check with a count of rows where
both columns are non-empty before relying on it.

## Per-dialect mechanics

- **Snowflake:** VARIANT paths and casts on each leaf —
  `COALESCE(unstruct_event_com_acme_checkout_1:order_id::VARCHAR, unstruct_event_com_acme_checkout_2:order_id::VARCHAR)`.
  For entities, flatten each version column in its own `UNION ALL` branch; don't flatten a COALESCE
  of the columns, which reads only the first populated one.
- **Databricks and BigQuery:** coalesce the extracted **leaf fields**, never the whole columns — the
  struct types differ between major versions (different field sets), so a whole-column COALESCE can
  fail strict typing.
- **BigQuery:** under Loader v1 or compatibility mode the coalesce list may need per-**minor**
  columns too (`_1_0_0`, `_1_0_1`, `_2_0_0`). Inspect `INFORMATION_SCHEMA.COLUMNS` first — already
  the standing rule in `dialect-bigquery.md`.
- **Redshift:** no in-row columns — each major version is its own shredded table
  (`atomic.com_acme_product_1`, `atomic.com_acme_product_2`). UNION ALL the tables with aligned
  select lists (their column sets differ across majors), or LEFT JOIN each to `atomic.events` and
  COALESCE — either way keeping the both-keys join rule from `dialect-redshift.md`
  (`root_id = event_id AND root_tstamp = collector_tstamp`) on every table.
