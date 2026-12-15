import { Marked, Renderer } from "marked";
import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show, type JSX } from "solid-js";
import { createChat, type ChatClient, type ChatSnapshot, type Message } from "./index.js";
import { ActionIcon, Surface, type SurfaceProps } from "./surface.js";
import { Theme } from "./styles.js";

export { Surface } from "./surface.js";
export type { SurfaceProps, SurfaceUpdate, HostAction } from "./surface.js";

function escaped(text: string) {
  return text.replace(/[&<>"']/g, (value) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[value]!);
}

const renderer = new Renderer();
renderer.html = ({ text }) => escaped(text);
renderer.image = ({ text }) => escaped(text);
renderer.link = function ({ href, tokens }) {
  const label = this.parser.parseInline(tokens);
  if (!/^(?:https:\/\/|mailto:)/i.test(href) && (!href.startsWith("/") || href.startsWith("//"))) return label;
  if (/[\\\x00-\x20]/u.test(href)) return label;
  return '<a href="' + escaped(href) + '" rel="noopener noreferrer">' + label + '</a>';
};
const markdown = new Marked({ renderer, gfm: true, async: false });

export function Text(props: { text: string }) {
  const html = createMemo(() => markdown.parse(props.text, { async: false }));
  return <div class="noeti-markdown noeti-theme"><Theme><div innerHTML={html()} /></Theme></div>;
}

export type InputProps = {
  value: string;
  placeholder?: string;
  disabled?: boolean;
  onValue?: (value: string) => void;
  onSend?: () => void;
  onPaste?: (event: ClipboardEvent) => void;
  inputRef?: (element: HTMLTextAreaElement) => void;
};
export function Input(props: InputProps) {
  return <textarea aria-label={props.placeholder ?? "Message"} rows={2} placeholder={props.placeholder ?? "Write a message"} disabled={props.disabled}
    value={props.value} ref={(node) => props.inputRef?.(node)}
    onInput={(event) => props.onValue?.(event.currentTarget.value)} onPaste={(event) => props.onPaste?.(event)}
    onKeyDown={(event) => {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing && props.onSend) {
        event.preventDefault();
        props.onSend();
      }
    }} />;
}

export type TranscriptProps = {
  state: ChatSnapshot;
  client: ChatClient;
  author?: (message: Message) => string;
  empty?: JSX.Element;
  onAction?: SurfaceProps["onHostAction"];
  watchSurface?: SurfaceProps["watchSurface"];
  onNavigate?: SurfaceProps["onNavigate"];
  canNavigate?: SurfaceProps["canNavigate"];
  allowImage?: SurfaceProps["allowImage"];
};

export function Transcript(props: TranscriptProps) {
  let scroll!: HTMLDivElement;
  let atEnd = true;
  createEffect(() => {
    if (props.state.messages.length && atEnd) scroll.scrollTop = scroll.scrollHeight;
  });
  const lookup = createMemo(() => new Map(props.state.messages.map((item) => [item.id, item])));
  const labels = { user: "You", assistant: "Assistant", human: "Support", system: "System" };
  return <Theme><div ref={scroll} class="noeti-transcript noeti-theme" role="log" aria-label="Conversation" part="transcript"
    onScroll={() => { atEnd = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 40; }}>
    <Show when={lookup().size} fallback={props.empty}><For each={Array.from(lookup().keys())}>{(id, index) => {
      const message = createMemo(() => lookup().get(id)!);
      const item = () => message().surface;
      return <article class="noeti-message" data-sender={message().role} part="message">
        <Show when={props.author || props.state.messages[index() - 1]?.role !== message().role}>
          <small class="noeti-author" hidden={!props.author && message().role === "user"}>{props.author?.(message()) ?? labels[message().role]}</small>
        </Show>
        <div class="noeti-message-content">
          <Show when={message().text}><Show when={message().role === "assistant"} fallback={<p>{message().text}</p>}><Text text={message().text} /></Show></Show>
          <For each={message().images}>{(image) => <Show when={props.client.imageURL(image.ref)} fallback={<p>Attachment unavailable</p>}>
            {(url) => <img src={url()} alt={image.name ?? "Attached image"} loading="lazy" referrerpolicy="no-referrer" />}
          </Show>}</For>
          <Show when={item()}>{(surface) => <Surface item={surface()}
            actionable={props.state.mode === "participant" && !props.state.archived && !props.state.busy && !props.state.handoff && props.state.continuation === surface().sourceResponseId}
            fields={props.client.fields(surface())} onFieldsChange={(fields) => props.client.setFields(surface(), fields)}
            onAction={(action) => props.client.submitAction(action)} onHostAction={props.onAction} watchSurface={props.watchSurface}
            canNavigate={props.canNavigate} onNavigate={props.onNavigate} allowImage={props.allowImage} />}</Show>
          <Show when={message().delivery && message().delivery !== "sent"}><small>{message().delivery}</small></Show>
        </div>
      </article>;
    }}</For></Show>
  </div></Theme>;
}

export function Composer(props: { state: ChatSnapshot; client: ChatClient; placeholder?: string }) {
  const [uploads, setUploads] = createSignal(0);
  const [selected, select] = createSignal("");
  let picker!: HTMLInputElement;
  const customer = () => selected() || props.state.messages.filter((message) => message.role === "user").at(-1)?.responseId;
  const disabled = () => props.state.loading || props.state.busy || props.state.archived;
  async function uploadsFrom(files: FileList) {
    setUploads((count) => count + files.length);
    for (const file of Array.from(files)) {
      try { await props.client.upload(file); }
      finally { setUploads((count) => count - 1); }
    }
  }
  function send() {
    if (disabled() || uploads()) return;
    if (props.state.mode === "operator") {
      const id = customer();
      const text = props.state.draft.text;
      if (id && text.trim()) void props.client.reply(id, text);
    } else void props.client.send();
  }
  return <Theme><form class="noeti-composer noeti-theme" part="composer" onSubmit={(event) => { event.preventDefault(); send(); }}>
    <Show when={props.state.mode === "operator"}><label>Reply to
      <select value={customer() ?? ""} disabled={disabled()} onChange={(event) => select(event.currentTarget.value)}>
        <option value="">Select a message</option>
        <For each={props.state.messages.filter((message) => message.role === "user" && message.responseId)}>{(message) =>
          <option value={message.responseId}>{message.text || "Image"}</option>}</For>
      </select></label></Show>
    <Show when={props.state.draft.images.length}><div class="noeti-images"><For each={props.state.draft.images}>{(image) =>
      <span>
        <Show when={props.client.imageURL(image.ref)}>{(url) => <img alt={image.name ?? "Attached image"} src={url()} />}</Show>
        <button type="button" disabled={disabled()} onClick={() => props.client.removeImage(image.ref)}>Remove {image.name ?? "image"}</button>
      </span>
    }</For></div></Show>
    <Input value={props.state.draft.text} placeholder={props.placeholder} disabled={disabled()}
      onValue={(value) => props.client.setDraft(value)} onSend={send}
      onPaste={(event) => {
        if (props.state.canUpload && event.clipboardData?.files.length) {
          event.preventDefault();
          void uploadsFrom(event.clipboardData.files);
        }
      }} />
    <Show when={props.state.canUpload}>
      <input hidden ref={picker} type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={() => { if (picker.files?.length) void uploadsFrom(picker.files); picker.value = ""; }} />
      <button type="button" aria-label="Attach images" title="Attach images" disabled={disabled()} onClick={() => picker.click()}><ActionIcon name="plus" /></button>
    </Show>
    <Show when={props.state.mode === "operator"}><button type="button" disabled={disabled()}
      onClick={() => { void props.client.resume(); }}>Resume automation</button></Show>
    <Show when={uploads()}><span role="status">Uploading images…</span></Show>
    <Show when={props.state.busy && props.state.mode === "participant"} fallback={
      <button type="submit" aria-label={props.state.mode === "operator" ? "Reply" : "Send"} data-variant="primary"
        disabled={disabled() || !!uploads() || !props.state.draft.text.trim() && !props.state.draft.images.length}><ActionIcon name="up" /></button>
    }>
      <button type="button" aria-label="Stop" data-variant="primary" onClick={() => void props.client.stop()}><ActionIcon name="stop" /></button>
    </Show>
  </form></Theme>;
}

export type ChatProps = Omit<TranscriptProps, "client" | "state"> & {
  endpoint?: string;
  chatId?: string;
  client?: ChatClient;
  header?: JSX.Element;
  footer?: JSX.Element;
  placeholder?: string;
  composer?: (state: ChatSnapshot, client: ChatClient) => JSX.Element;
};

export function Chat(props: ChatProps) {
  const [connection, connect] = createSignal<{ client: ChatClient; state: ChatSnapshot }>();
  onMount(() => createEffect(() => {
    const supplied = props.client;
    const endpoint = props.endpoint;
    const chatId = props.chatId;
    if (!supplied && !endpoint) return connect(undefined);
    const client = supplied ?? createChat({ endpoint: endpoint!, chatId });
    const off = client.subscribe((state) => connect({ client, state }));
    if (!supplied) void client.open();
    onCleanup(() => {
      off();
      if (!supplied) client.dispose();
    });
  }));
  return <Theme><div class="noeti-chat noeti-theme">
    {props.header}
    <Show when={connection()} fallback={<p>Chat is unavailable.</p>}>{(value) => <>
      <Show when={value().state.loading}><p role="status">Loading conversation…</p></Show>
      <Show when={value().state.handoff && value().state.mode === "participant"}><p class="noeti-handoff" role="status">Support is handling this conversation.</p></Show>
      <Transcript state={value().state} client={value().client} onAction={props.onAction} watchSurface={props.watchSurface} author={props.author} empty={props.empty}
        onNavigate={props.onNavigate} canNavigate={props.canNavigate} allowImage={props.allowImage} />
      <Show when={value().state.error}><div role="alert">{value().state.error} <button type="button" onClick={() => { void value().client.retry(); }}>Retry</button></div></Show>
      <Show when={!value().state.archived}>{props.composer?.(value().state, value().client) ??
        <Composer state={value().state} client={value().client} placeholder={props.placeholder} />}</Show>
    </>}</Show>
    {props.footer}
  </div></Theme>;
}
