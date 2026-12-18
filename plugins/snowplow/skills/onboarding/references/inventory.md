# Stage 1 Inventory

The output of this stage is one row in the progress file with these fields:

- Customer: `trial` or `existing`.
- Pipeline: id and collector host.
- Micro: id and endpoint.
- Vendor: a reverse domain such as `com.acme`.
- Project root: the directory every later path is relative to.
- Target app: platform, framework, boot file, run command, and the app ID and collector when a tracker is already configured, blank otherwise.
- Existing Console objects to reuse: a source app for the target app, a tracking plan for it, a destination, each when present.
- Existing analytics: the other analytics tool the target app already sends events to, and what the user chose to do about it, blank when there is none.
- Tracking definitions: managed from Console or as code.

Customer. `get_organization`: `Organization type: trial` means trial, any other type means existing.

Pipeline and Micro. `list_pipelines`: the only pipeline on a trial, the one labelled dev for an existing customer, with its collector host. `list_micros`: the Micro id and endpoint. If there are multiple - pick one.

Vendor. The default vendor from `get_organization` when it is the company's domain (`com.snowplowanalytics`), otherwise the reverse domain of the product or company found in the repo (`com.acme`). On a trial the default comes from the sign-up email, so a personal provider such as `com.gmail` is not the company's domain and the repo wins.

Target app, the thing the tracking goes into. Look at the directory: the language's manifest and the framework it names, an existing Snowplow tracker import, `snowtype.config.*`.

- An app in the directory: instrument it. Record the platform, the framework, the file where it boots and the run command. Any platform with a Snowplow tracker works, the platform table in `references/instrumentation.md` has the per-platform pieces. The app ID is chosen in Stage 3.
- No app in the directory: say in one line that Stage 1b builds a demo shop, which fills in the app fields. A user who asks for tracking with no code in front of them expects something to click on, not a shell command.
- A tracker or Snowtype config already present: keep it, record the app ID and the collector it uses, which may differ from the pipeline's, and skip the install parts of Stage 4.

Tracking definitions. Load the `tracking-design` skill and decide as its Two Ways to Manage Tracking section describes, before Stage 3 creates anything. Use only that section here: the rest of the skill is for Stage 2.

Existing analytics. While scanning the target app, also look for another analytics tool it already sends events to: Segment, RudderStack, Google Analytics 4 or Google Tag Manager, Amplitude, Adobe, or PostHog. Phase 1 of the `existing-analytics` skill lists the packages, calls and script hosts to search for. When one is found, stop and ask the user before Stage 2, naming the tool and the file it was found in:

- Continue the onboarding: design and add native Snowplow tracking next to the tool, which keeps working. This is the path that ends with a first query over the collected data.
- Switch to the `existing-analytics` skill: send a copy of the events the tool already tracks to Snowplow through an adapter, without retagging. They go through the pipeline like native events, so they load into the warehouse or lake, and Signals can use them to calculate attributes if it is enabled in the organization.

Record the tool and the answer in the progress file, so a resumed run does not ask again. If the user switches, mark Stage 1 `done` and Stages 1b to 7 `skipped` with the note `handed over to existing-analytics`, then follow that skill. The user can come back to the onboarding later, since both ways of tracking can run side by side. When no such tool is found, say nothing and continue.

Project root, set once the directory is scanned: the current directory when it holds the app or is empty, otherwise a new `snowplow-demo` directory created now. Every later path is relative to it, and the progress file goes in its `docs/`.

Existing Console objects. `list_source_apps`, `list_tracking_plans`, `list_destinations`: record a source app whose app IDs include the target app's, a tracking plan linked to that source app, and whether a destination exists. Stage 3 extends them instead of creating duplicates, and Stage 6 is already done when a destination exists. On a fresh trial all three are empty.
