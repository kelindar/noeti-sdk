# Noeti SDK

Embed a Noeti conversation in a web application. The SDK owns interaction, streaming and rendering. Your application authenticates its customers and selects which conversation to open.

## Install

The initial package is private. Configure registry access for the `@kelindar` scope and give the installing account or CI workflow read access to the package.

```ini
@kelindar:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

Keep the token in your environment or secret store. Install with `bun add @kelindar/noeti-sdk`. We publish from matching `v*` tags in the SDK repository. Upgrade with a pinned package version and your normal lockfile process.

## Browser

```tsx
import { Chat } from "@kelindar/noeti-sdk/solid";

export default function Support() {
  return <Chat endpoint="/api/chat" />;
}
```

Use Solid 1.9 in a native Solid host. Other hosts import the browser entry and mount the Custom Element. In an SSR application, load the browser entry only on the client.

```html
<script type="module">
  import "@kelindar/noeti-sdk/web";
</script>
<noeti-chat endpoint="/api/chat"></noeti-chat>
```

Bundle the HTML example with your application or serve the installed `dist/web.js` as a local static module. Dependencies and Solid's runtime are included in the web build.

The endpoint resolves the current conversation using the authenticated session. Opening creates nothing. The first message starts a Chat if the selected thread has no active Chat. After archive, the same key starts a new Chat on its next message.

## Go endpoint

Import `github.com/kelindar/noeti-sdk/go`. Mount the handler with the prefix stripped. Use an exact match for the base path and a subtree match for attachments and stop.

```go
chat, err := noeti.NewChat(noeti.Config{
    URL:   "https://your-noeti-host/api/acme",
    Key:   os.Getenv("NOETI_CHAT_KEY"),
    Agent: "support/assistant",
    Resolve: func(r *http.Request) (noeti.Session, error) {
        user, err := authenticatedUser(r)
        if err != nil {
            return noeti.Session{}, err
        }
        return noeti.Session{Subject: user.ID, Thread: "support"}, nil
    },
})
if err != nil {
    return err
}
support := http.StripPrefix("/api/chat", chat)
mux.Handle("/api/chat", support)
mux.Handle("/api/chat/", support)
```

The key must have a Noeti delegation grant for the released agent. Use an immutable opaque subject and a stable thread key. To let an application choose a thread per case, verify case access in the resolver and return its stable key. The handler resolves identity on every request and keeps the credential on the server. Noeti authorizes reads, turns, image operations and continuations for the same participant. See the [runnable local example](examples/browser/).

### Endpoint contract

Implement these operations behind the same-origin application endpoint if you use another backend language.

| Request | Response |
| --- | --- |
| `GET /api/chat?after=...` | JSON with `items` and optional `chat`, `continuation`, `active`, `activeResponseId`, `handoff`, `canUpload`, `archived` and `next`. Without an active Chat return an empty item list. |
| `POST /api/chat` | AG-UI SSE. Preserve canonical thread, run ID and stream events. Use the authenticated subject, selected thread and released agent server-side. |
| `POST /api/chat/images` | Stage raw image bytes using the request MIME type. Return `{ "ref": "..." }`. |
| `GET /api/chat/images?ref=...` | Authenticated content retrieval. |
| `POST /api/chat/stop` | Cancel the observed active run by `responseId`, `runId` or both. Include `chat` when known. Return 204 on success. |

Transcript entries carry `id`, `input`, `output` and optional `outputAuthor` and `delivery`. Return a server continuation only if it can be used for the next turn. Preserve rich Widget extensions and stable item IDs. Forward `llmux.item` custom events as sent by Noeti. A message stored during handoff completes with `result.metadata.disposition` set to `saved_for_staff`. Polling retrieves the subsequent human response.

## Headless and host-owned session

```ts
import { createChat } from "@kelindar/noeti-sdk";

const chat = createChat({ endpoint: "/api/chat" });
const unsubscribe = chat.subscribe((snapshot) => updateUI(snapshot));
await chat.open();
await chat.send("Hello");

// On teardown:
unsubscribe();
chat.dispose();
```

Use `<Chat client={chat} />` or assign the `client` JS property on `noeti-chat` if your app owns the session. The host opens and disposes that client. The element releases its own subscriptions when disconnected. Switch users by disposing the current client and creating a fresh client.

The client sends one turn at a time. Retries preserve the original request ID and exact parent. A definitive failure requires a new submission. Disconnecting or removing a view aborts local streaming and leaves the server run alone. `stop()` explicitly asks the server to stop the observed run. The client refreshes on reconnect and while the view is visible to receive human replies and recover saved messages.

### Operator integration

For Go 1.27 or later, install `github.com/kelindar/noeti-sdk/go/handoff@v0.2.0`. Create one `handoff.New(origin, inboxKey)` client per inbox credential and reuse it across requests. Pass the chat's `storage.URN` and active handoff ID to `Transcript`, `Reply` and `Resume`. Keep the participant delegation key separate.

Construct a separate client with `createChat({ operator: { read, reply, resume } })`. Resolve the right inbox and active handoff on the host. Check staff access on every request. The host transport forwards reads, replies and resume using the existing Noeti handoff endpoints and an inbox credential kept on the server.

Reply receives `customerMessageId`, `text` and `idempotencyKey`. A repeated reply must use the same key and payload. Preserve delivery state in transcript rows. Staff controls are independent of participant turns and staff can inspect saved Widgets without activating them. Revoke access when the handoff ends.

## Host interactions

The default chat still needs only an endpoint. To handle a Button locally, set `host: true` on the Button and provide `onAction` on Chat. Standalone Surface uses `onHostAction` for this callback and keeps `onAction` for normal chat turns. The Web Components accept the same JavaScript properties.

```ts
import type { HostAction } from "@kelindar/noeti-sdk/solid";

chatElement.onAction = async ({ name, context, files }: HostAction) => {
  if (name !== "savePass") throw new Error("Unknown action");
  const form = new FormData();
  form.set("upload", files.upload);
  form.set("note", String(context.note ?? ""));
  const response = await fetch("/api/visit/pass", { method: "POST", body: form });
  if (!response.ok) throw new Error("Upload failed");
  return response.json();
};
```

A Sheet opens a modal containing its child. Each FileField supplies one File under its component ID to the host button in that sheet. Outside sheets, the scope is the outer surface. Files stay out of the chat transport. Validate the event, permissions, uploaded bytes and size on your server. Camera capture depends on browser and device support.

Return nothing to finish locally or return `{revision, payload}` for a read-only replacement. Use the same surface ID and a full three-message v1 payload. For ongoing updates, assign `watchSurface(item, update)` to subscribe to your backend and return an unsubscribe function. Call `update({revision, payload})` with increasing positive integer revisions. Resend current state when a view remounts. Updates leave the stored transcript unchanged.

For quantity controls, set `stepper: {min: 1, max: 5, step: 1}` on a NumberField bound to `/units`. A Text with `text: "AED"` and `total: {quantity: {path: "/units"}, unit: 350}` displays the current estimate. Recalculate on the server before booking. See the [browser example](examples/browser/main.tsx) with `?mode=web&visit` or `?mode=solid&rating`.

## Styles and compatibility

The renderer supplies structure and keyboard behavior. The light DOM uses scoped classes and semantic attributes. Set custom properties on the host, such as `--noeti-font`, `--noeti-text`, `--noeti-surface`, `--noeti-message`, `--noeti-user-message`, `--noeti-border`, `--noeti-radius`, `--noeti-space`, `--noeti-accent`, `--noeti-focus` and `--noeti-shadow`. Status color hooks include `--noeti-success`, `--noeti-warning` and `--noeti-danger`.

Use Text variants `title`, `description`, `label` and `value` for conversational cards. Place a label and its value next to each other in a Column to group them. Explicit layout gaps take precedence.

The default chat follows Portal’s layout and the host’s CSS `color-scheme`. Set `--noeti-on-accent` for text on primary actions and `--noeti-user-text` for the text inside a custom user bubble. Choose contrasting colors when overriding backgrounds.

Use `data-sender`, `data-noeti-component`, `data-variant`, `data-tone` and accessibility attributes to adjust visual treatment. Stable structural parts include transcript, message, composer, card, option, option-image, tag and date-strip. Light-DOM styles can target `[part="option"]`. The Solid entry exposes Chat, Transcript, Composer and Surface as separate building blocks. The element accepts JS properties for host callbacks, navigation policy and a host-owned client.

Widget images only load from same-origin policy by default. A host can provide `allowImage` to permit additional HTTPS origins. Images are fetched without credentials or redirects and need a supported raster MIME type. Participant attachments use the authenticated image route.

| Catalog | SDK |
| --- | --- |
| v1 | All 27 controls, including media, carousels, choices, dates and review actions |

The SDK uses the restricted A2UI 0.9.1 envelope and keeps unknown history inert. Noeti owns the catalog and validates submitted actions. This repository records the exported catalog and fixtures under `catalog/`. When upgrading Noeti or the SDK, run conformance tests against the selected snapshot before enabling a newer catalog.

## Develop

Run `bun install --frozen-lockfile`, `bun test`, `bun run build` and `bun run measure`. For the browser smoke test, install Chromium with `bun x playwright install chromium --only-shell` and run `bun run test:browser`. The example exercises equivalent Widgets in the native Solid and Web Component hosts and the endpoint path with a simulated stream.

Run the [local Go example](go/example/) to try the web component through an authenticated handler.
