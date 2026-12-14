import { createComponent, createSignal, Show, type JSX } from "solid-js";
import { render } from "solid-js/web";
import { Chat, Input, Surface, Text, type ChatProps, type InputProps, type SurfaceProps } from "./solid.js";

function mountElement<T extends object>(View: (props: T) => JSX.Element, keys: readonly (keyof T)[], attributes: Record<string, keyof T> = {}) {
  class ElementView extends HTMLElement {
    static readonly observedAttributes = Object.keys(attributes);
    private release?: () => void;
    private readonly props = createSignal<Partial<T>>({});

    update<K extends keyof T>(key: K, value: T[K]) {
      this.props[1]((before) => ({ ...before, [key]: value }));
    }

    connectedCallback() {
      if (this.release) return;
      for (const key of keys) {
        if (!Object.hasOwn(this, key)) continue;
        const own = this as unknown as T;
        const value = own[key];
        delete own[key];
        this.update(key, value);
      }
      this.release = render(() => createComponent(View, new Proxy({} as T, {
        get: (_, key) => this.props[0]()[key as keyof T],
        has: (_, key) => keys.includes(key as keyof T),
        ownKeys: () => keys.map(String),
        getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
      })), this);
    }

    disconnectedCallback() {
      this.release?.();
      this.release = undefined;
    }

    attributeChangedCallback(name: string, _old: string | null, value: string | null) {
      const key = attributes[name];
      if (key !== undefined) this.update(key, (value ?? undefined) as T[typeof key]);
    }

    focus(options?: FocusOptions) {
      const input = this.querySelector("textarea");
      if (input) input.focus(options);
      else super.focus(options);
    }

    getProperty<K extends keyof T>(key: K): T[K] | undefined { return this.props[0]()[key]; }
  }
  for (const key of keys) {
    Object.defineProperty(ElementView.prototype, key, {
      get(this: ElementView) { return this.getProperty(key); },
      set(this: ElementView, value: T[typeof key]) { this.update(key, value); },
    });
  }
  return ElementView;
}

function WebSurface(props: Partial<SurfaceProps>) {
  return <Show when={props.item}>{(_item) => createComponent(Surface, props as SurfaceProps)}</Show>;
}

function WebInput(props: Partial<InputProps>) {
  return createComponent(Input, props as InputProps);
}

function WebText(props: { text?: string }) {
  return <Text text={props.text ?? ""} />;
}

export type NoetiChatElement = HTMLElement & ChatProps;
export type NoetiSurfaceElement = HTMLElement & Partial<SurfaceProps>;
export type NoetiInputElement = HTMLElement & Partial<InputProps>;
export type NoetiTextElement = HTMLElement & { text?: string };

declare global {
  interface HTMLElementTagNameMap {
    "noeti-chat": NoetiChatElement;
    "noeti-surface": NoetiSurfaceElement;
    "noeti-input": NoetiInputElement;
    "noeti-text": NoetiTextElement;
  }
}

/** Registration is safe to call more than once in a browser. */
export function registerNoetiElements(registry = globalThis.customElements) {
  if (!registry || typeof HTMLElement === "undefined") return;
  if (!registry.get("noeti-chat")) registry.define("noeti-chat", mountElement<ChatProps>(Chat, [
    "endpoint", "chatId", "client", "author", "onNavigate", "canNavigate", "allowImage", "header", "footer",
    "empty", "placeholder", "composer",
  ], { endpoint: "endpoint", "chat-id": "chatId", placeholder: "placeholder" }));
  if (!registry.get("noeti-surface")) registry.define("noeti-surface", mountElement<Partial<SurfaceProps>>(WebSurface, [
    "item", "actionable", "submitting", "fields", "onFieldsChange", "onAction", "selectedId", "onSelect",
    "canNavigate", "onNavigate", "mountConnection", "selectedFrames", "onSelectedFrameChange", "allowImage",
  ]));
  if (!registry.get("noeti-input")) registry.define("noeti-input", mountElement<Partial<InputProps>>(WebInput, [
    "value", "placeholder", "disabled", "onValue", "onSend", "onPaste", "inputRef",
  ], { placeholder: "placeholder" }));
  if (!registry.get("noeti-text")) registry.define("noeti-text", mountElement(WebText, ["text"]));
}

registerNoetiElements();
