# Stage 4 Instrument

## Use the implementation-guidance skill

Load the `implementation-guidance` skill before writing any tracking code. The code follows its rules: look up each event specification and its schema properties before writing a call, take tracker install and initialisation from the tracker documentation and not from memory, and its Snowtype sections and notes.

The onboarding stays in charge of the run, so three parts of that skill change here:

- Do not ask its questions. The platform, the framework and the events come from Stages 1 to 3, the app ID from Stage 3, and no out-of-the-box events are turned on unless the user asked for them.
- Follow only its Stage 1, Instrument. Its later stages are this skill's Stages 3, 5 and 6.
- For credentials and the Snowtype configuration, follow this file, which covers the trial case.

Where that skill and this file differ, this file wins.

## Implementation

Decide first how the tracking is implemented, and record it in the progress file:

- Snowtype, when the platform's tracker is in the table below. It generates typed functions from the event specs, and the events they send carry the `event_specification` entity that lets Micro and the pipeline validate against the spec.
- Direct tracker calls otherwise, with the Iglu URIs from Stage 3 and no code generation.

Then credentials (Snowtype only), tracker, generated code, wiring. Run every command from the project root. Platform-specific pieces come from the table, everything else is the same on every platform.

## Credentials

Snowtype only. It reads the event specs with a browser login or a Console API key. Sending events with the CLI needs neither. `snowplow-cli` below means `npx --yes @snowplow/snowplow-cli@latest`, which always runs the latest version.

1. `snowplow-cli status`. If it passes and its `org_id` equals the id from `get_organization`, skip to the tracker. It also shows `auth=login` or `auth=api-key`: an API key, when one is configured, takes precedence over the login.
2. If it reports another organization with `auth=api-key`, an API key for that organization is configured. It wins over the login, so logging out and in again changes nothing. `status` does not say where the key is: it can be in the environment (`SNOWPLOW_CONSOLE_API_KEY`, `SNOWPLOW_CONSOLE_API_KEY_ID`, `SNOWPLOW_CONSOLE_ORG_ID`), in the project's `./.env`, or in the global CLI configuration, whose paths `snowplow-cli --help` shows. Stop and tell the user. Ask them to check these places and remove the key themselves, then start again from step 1. Never read, print or edit them yourself. A key in the environment or in `./.env` has to go, because Snowtype uses it too. A key in the global CLI configuration can stay if the user wants to keep it, since Snowtype does not read it: then do step 4 for Snowtype only, check the `org-id` that the login prints instead of step 5, and run no `snowplow-cli` command that reads or changes Console for the rest of the run; `snowplow-cli events send` is fine, as it needs no credentials.
3. If it reports another organization with `auth=login`, run `snowplow-cli logout`, then log in again in the next step.
4. `snowplow-cli login`. It opens the browser and saves one login that Snowtype shares, so `npx --yes @snowplow/snowtype@latest login` does the same. The user confirms the login in the browser: tell them to confirm it for their trial organization. When the account has access to several organizations the CLI lists them by name, with no ids, and asks for a number: pick the one whose name equals the name from `get_organization`, and ask the user when none matches or several have that name. If the session cannot open a browser, ask them to run the command themselves.
5. Run `snowplow-cli status` again, check the org id.

## Platform table

| Platform | Source app `tracker` | Snowtype `tracker` | Snowtype `language` | Docs |
|---|---|---|---|---|
| Web, npm | `javascript` | `@snowplow/browser-tracker` | `typescript` or `javascript` | [Web trackers](https://docs.snowplow.io/docs/sources/web-trackers.md) |
| Web, script tag | `javascript` | `@snowplow/javascript-tracker` | `javascript` | [Web trackers](https://docs.snowplow.io/docs/sources/web-trackers.md) |
| iOS | `ios` | `snowplow-ios-tracker` | `swift` | [Mobile trackers](https://docs.snowplow.io/docs/sources/mobile-trackers.md) |
| Android | `android` | `snowplow-android-tracker` | `kotlin` | [Mobile trackers](https://docs.snowplow.io/docs/sources/mobile-trackers.md) |
| React Native | `react_native` | `@snowplow/react-native-tracker` | `typescript` | [React Native tracker](https://docs.snowplow.io/docs/sources/react-native-tracker.md) |
| Flutter | `flutter` | `snowplow-flutter-tracker` | `dart` | [Flutter tracker](https://docs.snowplow.io/docs/sources/flutter-tracker.md) |
| Node.js | `nodejs` | `@snowplow/node-tracker` | `typescript` or `javascript` | [Node.js tracker](https://docs.snowplow.io/docs/sources/node-js-tracker.md) |
| Go | `golang` | `snowplow-golang-tracker` | `go` | [Go tracker](https://docs.snowplow.io/docs/sources/golang-tracker.md) |
| Java | `java` | `snowplow-java-tracker` | `java` | [Java tracker](https://docs.snowplow.io/docs/sources/java-tracker.md) |
| Google Tag Manager | `google_tag_manager` | `google-tag-manager` | `javascript-gtm` | [Google Tag Manager](https://docs.snowplow.io/docs/sources/google-tag-manager.md) |
| Python, .NET, Scala, Ruby, PHP, Rust, C++, Unity, Roku, pixel | `python`, `dotnet`, `scala`, `ruby`, `php`, `rust`, `cpp`, `unity`, `roku`, `pixel` | no Snowtype | | [All trackers](https://docs.snowplow.io/docs/sources.md) |

Install and initialisation details come from the Docs column.

## Initialise the tracker

Once, where the app boots. The collector host and app ID go where the app keeps its other settings, and as constants next to the tracker init when it has none, never in `.env`, which is for secrets. Point it at the Micro endpoint. Stage 6 switches it to the pipeline collector once a destination is active and, for an existing customer, the schemas are in PROD. Web example:

```typescript
import { newTracker } from "@snowplow/browser-tracker";

newTracker("sp", collectorHost, { appId: "acme-web" });
```

Collector hosts: Micro `https://<id>.apps.snowplowanalytics.com`, pipeline `<name>.collector.snplow.net`. Mobile trackers take the same host and app ID in their tracker configuration.

## Snowtype

Node.js 24.15 or newer. Write `snowtype.config.json` at the app root with this content, replacing the placeholders with the organization id from `get_organization`, the tracker and language from the platform table and the tracking plan id from Stage 3:

```json
{
  "organizationId": "<org-id>",
  "tracker": "<tracker>",
  "language": "<language>",
  "outpath": "./src/snowplow",
  "igluCentralSchemas": [],
  "dataStructures": [],
  "repositories": [],
  "eventSpecificationIds": [],
  "dataProductIds": ["<tracking-plan-id>"]
}
```

When the tracking definitions are managed as code, Snowtype generates from the local tracking plans instead, as the `implementation-guidance` skill describes.

Then run `npx --yes @snowplow/snowtype@latest generate`. If it stops with "Required API key credentials not detected" although `snowplow-cli status` passed with `auth=api-key`, the key is in the global Snowplow CLI configuration, which Snowtype does not read: run `snowplow-cli login`, which Snowtype shares.

Output: one source file with a `create<Entity>` function per entity and a `track<Spec>Spec` function per event spec in TypeScript and JavaScript, `to<Spec>Spec()` extension functions on the generated event types in Swift and Kotlin, and `.snowtype-lock.json` pinning the spec versions. Commit all of it. After the plan changes run `npx --yes @snowplow/snowtype@latest update --yes` then `generate` again. `update --latestDraft` picks up draft specs, which is what an existing customer at DEV needs. Snowtype does not install the tracker and cannot generate for template plans.

## Wiring

For each event spec, go to the handler found in Stage 2, build the entity, call the spec function. Web example with Snowtype:

```typescript
import { createProduct, trackAddToCartSpec } from "./snowplow/snowplow";

trackAddToCartSpec({
  context: [createProduct({ id: product.id, name: product.name, price: product.price, currency: "EUR" })],
});
```

Build the app and fix type errors at the call sites, never in the generated file.

Without Snowtype: call the tracker's self-describing event method with the event's Iglu URI and an empty payload, and pass each entity with its Iglu URI and data. These events carry no `event_specification` entity, so Micro and the pipeline validate them against the schema only, and the autogenerated model in Stage 7 needs `eventSpecificationContextFiltering: false`.

## CLI events

For a target without code yet, to exercise the Micro without driving the app, or to test the schemas in Stage 5, send one event per spec with the CLI. `--collector` takes the host without the scheme, so for the Micro drop the `https://`:

```
snowplow-cli events send --collector <collector-host> --app-id acme-web \
  --schema iglu:com.acme/add_to_cart/jsonschema/1-0-0 --json '{}' \
  --entities '[{"schema":"iglu:com.acme/product/jsonschema/1-0-0","data":{"id":"p1","name":"Mug","price":9.5,"currency":"EUR"}}]'
```

Like direct tracker calls, they carry no `event_specification` entity.

## Docs

- [All trackers](https://docs.snowplow.io/docs/sources.md)
- [Web tracker quick start](https://docs.snowplow.io/docs/sources/web-trackers/quick-start-guide.md)
- [Install Snowtype](https://docs.snowplow.io/docs/event-studio/implement-tracking/install-snowtype.md)
- [Snowtype configuration reference, supported trackers](https://docs.snowplow.io/docs/event-studio/implement-tracking/configuration-reference.md)
- [Generated code](https://docs.snowplow.io/docs/event-studio/implement-tracking/generate-tracking-code.md)
- [Keep code up to date](https://docs.snowplow.io/docs/event-studio/implement-tracking/keep-code-up-to-date.md)
- [CLI send events](https://docs.snowplow.io/docs/api-reference/snowplow-cli/send-events.md)
