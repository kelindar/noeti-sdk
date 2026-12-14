import { ChatError, runAGUITurn, type AGUITurn, type BaseEvent, type Fetch, type RunAgentInput } from "./agui.js";
import { decodeAGUIEvent } from "./events.js";
import { chatCatalogSupport, richChatCatalogID, pointerValue, uiItem, type Surface, type UIAction, type UIItem } from "./catalog.js";

export type Image = Readonly<{ ref: string; name?: string }>;
export type Message = Readonly<{
  id: string;
  responseId?: string;
  role: "user" | "assistant" | "human" | "system";
  text: string;
  images?: readonly Image[];
  surface?: UIItem;
  delivery?: string;
}>;
export type Draft = Readonly<{ text: string; images: readonly Image[] }>;
export type ChatSnapshot = Readonly<{
  chat?: string;
  continuation?: string;
  activeResponseId?: string;
  messages: readonly Message[];
  draft: Draft;
  busy: boolean;
  loading: boolean;
  handoff: boolean;
  archived: boolean;
  canUpload: boolean;
  mode: "participant" | "operator";
  error?: string;
  retryable: boolean;
}>;
export type Item = {
  id?: string;
  role?: string;
  type?: string;
  content?: Array<{ type: string; text?: string; file_id?: string; media?: { ref?: string } }>;
  data?: Record<string, unknown>;
};
export type Entry = {
  id: string;
  input?: Item[];
  output?: Item[];
  outputAuthor?: "human" | "automation";
  delivery?: string;
  createdAt?: string;
  status?: string;
};
export type Page = {
  chat?: string;
  continuation?: string;
  activeResponseId?: string;
  active?: boolean;
  handoff?: boolean;
  archived?: boolean;
  canUpload?: boolean;
  items: Entry[];
  next?: string;
};
export type Stop = { chat?: string; responseId?: string; runId?: string };
export type Read = { chat?: string; after?: string; signal: AbortSignal };
type Turn = Omit<AGUITurn, "endpoint" | "fetch">;
type Reply = { customerMessageId: string; text: string; idempotencyKey: string };
export type ParticipantTransport = {
  read(request: Read): Promise<Page>;
  run(turn: Turn): Promise<unknown>;
  stop?(target: Stop, signal: AbortSignal): Promise<void>;
  upload?(file: Blob, signal: AbortSignal): Promise<Image>;
  imageURL?(ref: string): string;
};
export type OperatorTransport = {
  read(request: Read): Promise<Page>;
  reply(request: Reply, signal: AbortSignal): Promise<void>;
  resume(signal: AbortSignal): Promise<void>;
  imageURL?(ref: string): string;
};

export type ChatOptions =
  | { endpoint: string; fetch?: Fetch; chatId?: string; catalogSupport?: AGUITurn["catalogSupport"] }
  | { transport: ParticipantTransport; chatId?: string; target?: string; catalogSupport?: AGUITurn["catalogSupport"] }
  | { operator: OperatorTransport; chatId?: string };

export interface ChatClient {
  get snapshot(): ChatSnapshot;
  subscribe(listener: (state: ChatSnapshot) => void): () => void;
  open(chatId?: string): Promise<void>;
  refresh(): Promise<void>;
  send(input?: string | Draft): Promise<void>;
  submitAction(action: UIAction): Promise<void>;
  stop(): Promise<void>;
  retry(): Promise<void>;
  setDraft(text: string): void;
  upload(file: Blob): Promise<void>;
  removeImage(ref: string): void;
  imageURL(ref: string): string | undefined;
  fields(item: UIItem): Readonly<Record<string, unknown>>;
  setFields(item: UIItem, fields: Readonly<Record<string, unknown>>): void;
  reply(customerMessageId: string, text: string): Promise<void>;
  resume(): Promise<void>;
  dispose(): void;
}

export function createFields(surface: Surface): Record<string, unknown> {
  const fields: Record<string, unknown> = Object.create(null);
  for (const component of surface.components.values()) {
    if ("value" in component && typeof component.value === "object" && component.value && "path" in component.value) {
      fields[component.value.path] ??= pointerValue(surface.data, component.value.path)
        ?? (component.component === "CheckBox" ? false : component.component === "MultiSelect" ? [] : "");
    }
  }
  return fields;
}

export function endpointTransport(endpoint: string, request: Fetch = fetch): ParticipantTransport {
  const base = endpoint.replace(/\/$/, "");
  const perform = async (url: string, init: RequestInit) => {
    const response = await request(url, { credentials: "same-origin", ...init });
    if (!response.ok) throw await ChatError.from(response);
    return response;
  };
  return {
    async read({ after, signal }) {
      const separator = base.includes("?") ? "&" : "?";
      const url = after ? base + separator + "after=" + encodeURIComponent(after) : base;
      return await (await perform(url, { signal })).json() as Page;
    },
    run: (turn) => runAGUITurn({ ...turn, endpoint: base, fetch: async (url, init) => perform(String(url), init ?? {}) }),
    async stop(target, signal) {
      await perform(base + "/stop", { method: "POST", body: JSON.stringify(target), headers: { "Content-Type": "application/json" }, signal });
    },
    async upload(file, signal) {
      return await (await perform(base + "/images", { method: "POST", body: file, headers: { "Content-Type": file.type }, signal })).json() as Image;
    },
    imageURL: (ref) => base + "/images?ref=" + encodeURIComponent(ref),
  };
}

type Pending = Pick<Turn, "requestID" | "threadID" | "previousResponseID" | "message" | "action">;
const emptyDraft: Draft = Object.freeze({ text: "", images: Object.freeze([]) });

export function createChat(options: ChatOptions): ChatClient {
  const operator = "operator" in options ? options.operator : undefined;
  const transport = "transport" in options ? options.transport : "endpoint" in options ? endpointTransport(options.endpoint, options.fetch) : undefined;
  const reader = operator ?? transport!;
  const mode = operator ? "operator" : "participant";
  const initial = (): ChatSnapshot => ({
    messages: [], draft: emptyDraft, busy: false, loading: false, handoff: Boolean(operator), archived: false,
    canUpload: Boolean(transport?.upload), retryable: false, mode,
  });
  let state = Object.freeze(initial());
  let generation = new AbortController();
  let opened = options.chatId;
  let disposed = false;
  let ready = false;
  let pending: Pending | undefined;
  let pendingReply: Reply | undefined;
  let failedImage: Blob | undefined;
  let uploading = 0;
  let request: AbortController | undefined;
  let reading: Promise<void> | undefined;
  let readRequested = false;
  let thread = "";
  let finished: string | undefined;
  let runningChat: string | undefined;
  let polling: ReturnType<typeof setTimeout> | undefined;
  let backoff = 2000;
  let provisional: Message[] = [];
  let committed: Message[] = [];
  let turnOpen = false;
  const listeners = new Set<(state: ChatSnapshot) => void>();
  const drafts = new Map<string, Draft>();
  const values = new Map<string, Readonly<Record<string, unknown>>>();

  function update(change: Partial<ChatSnapshot>) {
    if (disposed) return;
    state = Object.freeze({ ...state, ...change });
    for (const listener of listeners) listener(state);
  }

  function report(error: unknown, retryable = false) {
    update({ error: error instanceof Error ? error.message : "Chat request failed.", retryable });
  }

  function messages() {
    return Object.freeze([...committed, ...provisional].map((item) => Object.freeze(item)));
  }

  const identity = (item: UIItem) => [state.chat, item.sourceResponseId, item.sourceItemId, item.surface.surfaceId].join("\n");
  const key = () => state.chat ?? opened ?? "";
  const saveDraft = (draft: Draft) => {
    const frozen = Object.freeze({ ...draft, images: Object.freeze([...draft.images]) });
    drafts.set(key(), frozen);
    update({ draft: frozen });
  };

  function cancelPoll() {
    clearTimeout(polling);
    polling = undefined;
  }

  function schedule() {
    cancelPoll();
    if (disposed || !ready || turnOpen || !state.chat || state.archived || (typeof document !== "undefined" && document.hidden)) return;
    polling = setTimeout(() => { void refresh(); }, backoff);
    if (typeof polling === "object" && "unref" in polling) polling.unref();
  }

  async function load(signal: AbortSignal) {
    let after: string | undefined;
    let info: Page | undefined;
    const entries = new Map<string, Entry>();
    const cursors = new Set<string>();
    do {
      const page = await reader.read({ chat: opened, after, signal });
      if (signal.aborted) return;
      info ??= page;
      if (info.chat !== page.chat) {
        readRequested = true;
        return;
      }
      info = page;
      for (const entry of page.items) entries.set(entry.id, entry);
      after = page.next;
      if (after) {
        if (cursors.has(after)) throw new Error("Chat returned an invalid history cursor.");
        cursors.add(after);
      }
    } while (after);
    if (!info || signal.aborted) return;
    const moved = info.continuation !== state.continuation || info.handoff !== state.handoff || info.active !== state.busy;
    backoff = moved || info.active || info.handoff ? 2000 : Math.min(backoff * 2, 16000);
    const changed = info.chat !== state.chat;
    if (changed) {
      if (state.chat) {
        values.clear();
        provisional = [];
        pending = undefined;
      }
      const currentDraft = state.chat === undefined ? state.draft : emptyDraft;
      const draft = drafts.get(info.chat ?? opened ?? "") ?? currentDraft;
      drafts.set(info.chat ?? opened ?? "", draft);
      update({ draft });
    }
    if (entries.size || !info.chat || changed || committed.length === 0) committed = flatten(entries.values());
    const accepted = info.continuation && entries.has(responseKey(info.continuation));
    const reached = accepted && entries.get(responseKey(info.continuation!))?.status !== "in_progress";
    if (!turnOpen && !info.active && (finished ? info.continuation === finished || entries.has(responseKey(finished)) : reached)) provisional = [];
    if (!info.chat && !info.active) provisional = [];
    ready = true;
    const images = transport?.upload && info.canUpload !== false;
    // Only a complete transcript may advance the parent pointer.
    const continuation = info.continuation;
    update({
      chat: info.chat,
      continuation,
      activeResponseId: info.activeResponseId,
      messages: messages(),
      busy: Boolean(info.active || turnOpen),
      handoff: Boolean(info.handoff || operator),
      archived: Boolean(info.archived),
      canUpload: Boolean(images),
      loading: false,
    });
  }

  function refresh(): Promise<void> {
    if (disposed) return Promise.resolve();
    cancelPoll();
    if (reading) {
      readRequested = true;
      return reading;
    }
    const signal = generation.signal;
    const task = async () => {
      do {
        readRequested = false;
        try {
          await load(signal);
          backoff = 2000;
        } catch (error) {
          if (signal.aborted) return;
          if (error instanceof ChatError && [401, 403, 404].includes(error.status)) {
            ready = false;
            committed = [];
            provisional = [];
            values.clear();
            drafts.clear();
            pending = undefined;
            pendingReply = undefined;
            failedImage = undefined;
            update(initial());
            update({ chat: undefined, continuation: undefined, activeResponseId: undefined });
          }
          report(error);
          backoff = Math.min(backoff * 2, 30_000);
        }
      } while (readRequested && !signal.aborted);
    };
    reading = task().finally(() => {
      if (signal.aborted) return;
      reading = undefined;
      update({ loading: false });
      schedule();
    });
    return reading;
  }

  async function open(chatId = options.chatId) {
    cancelPoll();
    generation.abort();
    request?.abort();
    request = undefined;
    reading = undefined;
    generation = new AbortController();
    opened = chatId;
    thread = "";
    pending = undefined;
    pendingReply = undefined;
    committed = [];
    provisional = [];
    turnOpen = false;
    ready = false;
    update({ ...initial(), chat: undefined, continuation: undefined, activeResponseId: undefined, error: undefined, loading: true, draft: drafts.get(chatId ?? "") ?? emptyDraft });
    await refresh();
  }

  function eventData(event: BaseEvent, id: string) {
    const data = decodeAGUIEvent(event);
    switch (data?.kind) {
      case "start":
        if (data.threadId.startsWith("urn:")) runningChat = data.threadId;
        break;
      case "error":
        report(new Error(data.message));
        break;
      case "widget": {
        const itemID = data.id ?? id + ":widget";
        const text = data.item ? "" : "Interactive content is unavailable.";
        provisional = [...provisional.filter((item) => item.id !== itemID), { id: itemID, role: "assistant", text, surface: data.item }];
        update({ messages: messages() });
        break;
      }
      case "text": {
        const itemID = data.id ?? id + ":text";
        const item = provisional.find((part) => part.id === itemID);
        const next: Message = { id: itemID, role: "assistant", text: (item?.text ?? "") + data.delta };
        provisional = item ? provisional.map((part) => part.id === itemID ? next : part) : [...provisional, next];
        update({ messages: messages() });
        break;
      }
      case "finish":
        finished = data.responseId;
        if (data.savedForStaff) update({ handoff: true });
        break;
    }
  }

  async function execute(turn: Pending) {
    if (!transport || turnOpen || disposed) return;
    turnOpen = true;
    cancelPoll();
    request = new AbortController();
    const current = request;
    const signal = generation.signal;
    pending = turn;
    finished = undefined;
    runningChat = state.chat;
    provisional = turn.message ? [optimistic(turn)] : [];
    update({ busy: true, error: undefined, retryable: false, messages: messages() });
    try {
      await transport.run({
        ...turn,
        model: "target" in options ? options.target : undefined,
        catalogSupport: ("catalogSupport" in options ? options.catalogSupport : undefined) ?? { ...chatCatalogSupport, catalogId: richChatCatalogID },
        signal: current.signal,
        onEvent: (event) => { if (!current.signal.aborted && !signal.aborted) eventData(event, turn.requestID); },
      });
      if (signal.aborted) return;
      pending = undefined;
      if (turn.message) saveDraft(emptyDraft);
    } catch (error) {
      if (signal.aborted) return;
      const retryable = !current.signal.aborted && (!(error instanceof ChatError) || error.status === 409 || error.status >= 500);
      if (!retryable) pending = undefined;
      if (!current.signal.aborted) report(error, retryable);
    } finally {
      if (!signal.aborted) {
        request = undefined;
        turnOpen = false;
        await refresh();
      }
    }
  }

  async function start(message?: Turn["message"], action?: UIAction) {
    if (!ready && !disposed) await refresh();
    if (disposed || !transport || !ready || uploading || state.archived || state.busy || action && state.handoff) return;
    if (action && action.sourceResponseId !== state.continuation) {
      report(new Error("This response is no longer active."));
      return;
    }
    if (pending && state.retryable && JSON.stringify(action) === JSON.stringify(pending.action)
      && JSON.stringify(message && "content" in message ? message.content : undefined)
        === JSON.stringify(pending.message && "content" in pending.message ? pending.message.content : undefined)) {
      await execute(pending);
      return;
    }
    thread ||= crypto.randomUUID();
    await execute({ requestID: crypto.randomUUID(), threadID: state.chat ?? thread, previousResponseID: state.continuation, message, action });
  }

  async function staff(turn: Reply) {
    if (!operator || disposed || state.busy || !turn.text.trim()) return;
    const signal = generation.signal;
    pendingReply = turn;
    update({ busy: true, error: undefined, retryable: false });
    try {
      await operator.reply(turn, signal);
      if (!signal.aborted) {
        pendingReply = undefined;
        saveDraft(emptyDraft);
      }
    } catch (error) {
      if (!signal.aborted) report(error, true);
    } finally {
      if (!signal.aborted) {
        update({ busy: false });
        await refresh();
      }
    }
  }

  async function upload(file: Blob) {
    if (!transport?.upload || !state.canUpload || disposed) return;
    if (!file.size || file.size > 16 * 1024 * 1024 || state.draft.images.length + uploading >= 10) {
      report(new Error("Attach up to ten images, each no larger than 16 MiB."));
      return;
    }
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)) {
      report(new Error("Unsupported image type."));
      return;
    }
    const signal = generation.signal;
    uploading++;
    try {
      const image = await transport.upload(file, signal);
      if (!signal.aborted) {
        if (failedImage === file) failedImage = undefined;
        saveDraft({ ...state.draft, images: [...state.draft.images, { ...image, name: "name" in file ? String(file.name) : undefined }] });
        update({ error: undefined, retryable: false });
      }
    } catch (error) {
      if (!signal.aborted) {
        failedImage = file;
        report(error, true);
      }
    } finally {
      if (!signal.aborted) uploading--;
    }
  }

  function onVisible() {
    if (typeof document !== "undefined" && document.hidden) cancelPoll();
    else if (ready) void refresh();
  }

  if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisible);
  if (typeof window !== "undefined") {
    window.addEventListener("focus", onVisible);
    window.addEventListener("online", onVisible);
  }

  return {
    get snapshot() { return state; },
    subscribe(listener) {
      listeners.add(listener);
      listener(state);
      return () => { listeners.delete(listener); };
    },
    open,
    refresh,
    send(input = state.draft) {
      const draft: Draft = typeof input === "string" ? { text: input, images: [] } : input;
      if (!draft.text.trim() && draft.images.length === 0) return Promise.resolve();
      const content: Extract<RunAgentInput["messages"][number], { role: "user" }>["content"] = [
        ...draft.images.map((image) => ({ type: "image" as const, source: { type: "file" as const, value: image.ref } })),
      ];
      if (draft.text.trim()) content.unshift({ type: "text", text: draft.text });
      return start({ id: crypto.randomUUID(), role: "user", content });
    },
    submitAction: (action) => start(undefined, action),
    async stop() {
      const signal = generation.signal;
      if (!transport?.stop || !state.busy || !pending && !state.activeResponseId) return;
      try {
        await transport.stop({ chat: runningChat ?? state.chat, responseId: state.activeResponseId, runId: pending?.requestID }, signal);
        if (signal.aborted) return;
        request?.abort();
        pending = undefined;
        update({ retryable: false });
        await refresh();
      } catch (error) {
        if (!signal.aborted) report(error);
      }
    },
    retry() {
      if (!state.retryable) return refresh();
      if (pending) return execute(pending);
      if (pendingReply) return staff(pendingReply);
      if (failedImage) return upload(failedImage);
      return refresh();
    },
    setDraft(text) { if (!disposed) saveDraft({ ...state.draft, text }); },
    upload,
    removeImage(ref) { saveDraft({ ...state.draft, images: state.draft.images.filter((image) => image.ref !== ref) }); },
    imageURL: (ref) => reader.imageURL?.(ref),
    fields(item) { return values.get(identity(item)) ?? createFields(item.surface); },
    setFields(item, fields) { values.set(identity(item), Object.freeze({ ...fields })); },
    reply: (customerMessageId, text) => staff({ customerMessageId: responseKey(customerMessageId), text, idempotencyKey: crypto.randomUUID() }),
    async resume() {
      if (!operator || disposed || state.busy) return;
      const signal = generation.signal;
      update({ busy: true, error: undefined });
      try {
        await operator.resume(signal);
      } catch (error) {
        if (!signal.aborted) report(error);
      } finally {
        if (!signal.aborted) {
          update({ busy: false });
          await refresh();
        }
      }
    },
    dispose() {
      disposed = true;
      generation.abort();
      request?.abort();
      cancelPoll();
      listeners.clear();
      values.clear();
      drafts.clear();
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisible);
      if (typeof window !== "undefined") {
        window.removeEventListener("focus", onVisible);
        window.removeEventListener("online", onVisible);
      }
    },
  };
}

function responseKey(id: string) { return id.replace(/^resp_/, ""); }

function optimistic(turn: Pending): Message {
  const value = turn.message && "content" in turn.message ? turn.message.content : "";
  const images: Image[] = [];
  let text = typeof value === "string" ? value : "";
  if (Array.isArray(value)) {
    for (const part of value) {
      if (part.type === "text") text += part.text;
      if (part.type === "image" && part.source?.type === "file") images.push({ ref: part.source.value });
    }
  }
  return { id: turn.requestID + ":user", role: "user", text, images };
}

function flatten(entries: Iterable<Entry>): Message[] {
  const messages: Message[] = [];
  for (const entry of entries) {
    const responseId = "resp_" + responseKey(entry.id);
    const items = [...(entry.input ?? []), ...(entry.output ?? [])];
    for (const [index, item] of items.entries()) {
      const id = item.id ?? responseId + ":" + index;
      const role = index < (entry.input?.length ?? 0) ? "user" : entry.outputAuthor === "human" ? "human" : "assistant";
      if (item.type === "extension") {
        if (item.data?.kind === "ui") {
          const surface = uiItem({ ...item.data, id });
          messages.push({ id, responseId, role, surface, text: surface ? "" : "Interactive content is unavailable." });
        } else if (item.data?.kind === "ui_action") messages.push({ id, responseId, role, text: "Submitted a selection" });
        continue;
      }
      if (item.type && item.type !== "message") continue;
      const text = item.content?.map((part) => part.text ?? "").join("") ?? "";
      const images = item.content?.flatMap((part) => {
        const ref = part.type === "image" ? part.media?.ref : part.type === "input_image" ? part.file_id : undefined;
        return ref ? [{ ref }] : [];
      });
      if (text || images?.length) messages.push({ id, responseId, role, text, images, delivery: entry.delivery });
    }
  }
  return messages;
}
