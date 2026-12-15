import { createEffect, createMemo, createResource, createSignal, createUniqueId, For, Match, on, onCleanup, Show, Switch, untrack, type JSX } from "solid-js";
import { Dynamic } from "solid-js/web";
import { chatCatalogID, parseSurface, cardOptions, type MapPosition, type ListItem, type Contact, actionValues, datesFor, pointerValue, optionsFor, type ChoiceOption, type Component, type UIAction, type UIItem } from "./index.js";
import { createFields } from "./index.js";
import { framechartRows } from "./framechart.js";
import { Timeline } from "./timeline.js";
import { Theme } from "./styles.js";

type Fields = Readonly<Record<string, unknown>>;
type Cleanup = () => void;
export type SurfaceUpdate = { revision: number; payload: unknown };
export type HostAction = UIAction & { files: Readonly<Record<string, File>> };
export type SurfaceProps = {
  onHostAction?: (action: HostAction) => void | SurfaceUpdate | Promise<void | SurfaceUpdate>;
  watchSurface?: (item: UIItem, update: (change: SurfaceUpdate) => boolean) => Cleanup | void;
  item: UIItem;
  actionable?: boolean;
  submitting?: boolean;
  fields?: Fields;
  onFieldsChange?: (fields: Fields) => void;
  onAction?: (action: UIAction) => void | Promise<void>;
  selectedId?: string;
  onSelect?: (componentId: string) => void;
  canNavigate?: (urn: string) => boolean;
  onNavigate?: (urn: string) => void;
  mountConnection?: (node: HTMLElement, action: UIAction, label: string, fullWidth: boolean, disabled: boolean, submit: () => void) => Cleanup | void;
  selectedFrames?: Record<string, string | undefined>;
  onSelectedFrameChange?: (id: string, key?: string) => void;
  allowImage?: (url: URL) => boolean;
};

export function Surface(props: SurfaceProps) {
  const [localFields, updateFields] = createSignal<Fields>({});
  const [active, setActive] = createSignal(false);
  const [failed, setFailed] = createSignal(false);
  const [selected, select] = createSignal<Record<string, string | undefined>>({});
  const id = createUniqueId();
  // A replacement is a host view only. It cannot mint new server actions.
  const [replacement, replace] = createSignal<UIItem["surface"]>();
  let update: (change: SurfaceUpdate) => boolean = () => false;
  const identity = createMemo(() => [props.item.sourceResponseId, props.item.sourceItemId, props.item.surface.surfaceId].join("/"));
  createEffect(on(identity, () => {
    updateFields({});
    select({});
    setFailed(false);
    setActive(false);
    const item = props.item;
    let current = true;
    let revision = 0;
    replace(undefined);
    update = ({ revision: next, payload }) => {
      if (!current || !Number.isSafeInteger(next) || next <= revision) return false;
      const parsed = parseSurface(payload, chatCatalogID);
      if (!parsed || parsed.surfaceId !== item.surface.surfaceId) return false;
      revision = next;
      replace(parsed);
      return true;
    };
    const off = props.watchSurface?.(item, update);
    onCleanup(() => { current = false; off?.(); });
  }));
  const surface = () => replacement() ?? props.item.surface;
  const fields = createMemo(() => {
    const initial = createFields(surface());
    return replacement() ? initial : { ...initial, ...props.fields, ...localFields() };
  });
  const disabled = () => !!replacement() || !props.actionable || props.submitting || active() || !!props.onSelect;
  const dyn = (value: string | { path: string } | undefined) => {
    const data = typeof value === "object" ? pointerValue(surface().data, value.path) : value;
    return typeof data === "string" ? data : "";
  };
  const edit = (path: string, value: unknown) => {
    const changed = { ...fields(), [path]: value };
    updateFields(changed);
    props.onFieldsChange?.(changed);
  };
  const action = (componentId: string): UIAction | undefined => {
    const payload = actionValues(surface(), componentId, fields());
    if (!payload) return;
    return {
      ...payload, surfaceId: surface().surfaceId, sourceComponentId: componentId,
      sourceResponseId: props.item.sourceResponseId, sourceItemId: props.item.sourceItemId,
    };
  };
  async function submit(componentId: string, hostButton?: HTMLButtonElement) {
    if (disabled()) return;
    const dialog = hostButton?.closest("dialog");
    const files: Record<string, File> = Object.create(null);
    if (hostButton) {
      const scope = dialog ?? hostButton.closest(".noeti-surface");
      if (!scope || !props.onHostAction) return;
      for (const input of scope.querySelectorAll<HTMLInputElement>("input[type=file]")) {
        if (input.closest("dialog") !== dialog) continue;
        if (!input.reportValidity()) return;
        const file = input.files?.[0];
        if (file) files[input.name] = file;
      }
    } else if (!props.onAction) return;
    const payload = action(componentId);
    if (!payload) return setFailed(true);
    setFailed(false);
    setActive(true);
    const apply = update;
    try {
      if (hostButton) {
        const result = await props.onHostAction!({ ...payload, files });
        if (result) apply(result);
        dialog?.close();
      } else await props.onAction!(payload);
    } catch {
      if (apply === update && !replacement()) setFailed(true);
    } finally {
      if (apply === update) setActive(false);
    }
  }

  function Node(p: { componentId: string; insideButton?: boolean }): JSX.Element {
    const component = () => surface().components.get(p.componentId);
    return <Show when={component()} keyed>{(value) => {
      const content = () => <Content component={value} insideButton={p.insideButton} />;
      if (p.insideButton) return content();
      return <div data-noeti-component={value.component} data-component-id={value.id} data-selected={props.selectedId === value.id}
        class="noeti-node">
        <Show when={props.onSelect} fallback={content()}>
          <div inert={!(value.component === "Column" || value.component === "Row" || value.component === "Card")}>{content()}</div>
          <button class="noeti-select" type="button" aria-label={"Select " + value.id} aria-pressed={props.selectedId === value.id}
            onClick={() => props.onSelect?.(value.id)} />
        </Show>
      </div>;
    }}</Show>;
  }

  function total(t: NonNullable<Extract<Component, { component: "Text" }>["total"]>) {
    const quantity = fields()[t.quantity.path] ?? pointerValue(surface().data, t.quantity.path);
    if (typeof quantity !== "number" || !Number.isFinite(quantity * t.unit)) return "";
    return " " + (quantity * t.unit).toLocaleString(undefined, { maximumFractionDigits: 2 }) + (t.suffix ?? "");
  }

  function Content(p: { component: Component; insideButton?: boolean }): JSX.Element {
    const c = p.component;
    switch (c.component) {
      case "Text":
        return <Dynamic component={p.insideButton ? "span" : c.variant === "title" ? "h2" : c.variant === "h1" || c.variant === "h2" ? c.variant : "p"} data-variant={c.variant}>{dyn(c.text)}{c.total && total(c.total)}</Dynamic>;
      case "Divider": return <hr />;
      case "Icon": return <ActionIcon name={c.icon} />;
      case "Link": return <a class="noeti-link" href={dyn(c.url)} target="_blank" rel="noopener noreferrer">
        <Show when={typeof c.label !== "string" && c.label.path === "/filename"}><ActionIcon name="download" /></Show>
        {dyn(c.label) || "Open document"}<ActionIcon name="external-link" /></a>;
      case "Audio": return <audio controls preload="none" src={dyn(c.url)} />;
      case "Video": return <video controls preload="none" src={dyn(c.url)} />;
      case "List":
        return <ul><For each={pointerValue(surface().data, c.items.path) as ListItem[]}>{row =>
          <li><span>{row.label}</span> <strong>{row.value}</strong><small>{row.description}</small></li>}</For></ul>;
      case "Location": {
        const place = pointerValue(surface().data, c.position.path) as MapPosition;
        const coords = place.latitude + ", " + place.longitude;
        return <div class="noeti-column noeti-card noeti-info">
          <strong>{place.name ?? place.address ?? "Pinned location"}</strong><span>{place.name && place.address || coords}</span>
          <a href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(coords)} target="_blank" rel="noopener noreferrer">Open map <ActionIcon name="external-link" /></a></div>;
      }
      case "Contacts":
        return <For each={pointerValue(surface().data, c.contacts.path) as Contact[]}>{person => {
          const phone = person.phone?.replace(/[ ().-]/g, "");
          return <address class="noeti-column noeti-card noeti-info">
            <header><b aria-hidden="true">{person.name.trim().slice(0,1)}</b><div><strong>{person.name}</strong><small>{person.organization}</small></div></header>
            <Show when={phone && /^\+?\d+$/.test(phone)} fallback={<span>{person.phone}</span>}><a href={"tel:" + phone}>{person.phone}</a></Show>
            <Show when={person.email && /^[\w.+-]+@[\w.-]+$/.test(person.email)} fallback={<span>{person.email}</span>}><a href={"mailto:" + person.email}><ActionIcon name="mail" />{person.email}</a></Show>
            {person.address}<Show when={person.url}><a href={person.url} target="_blank" rel="noopener noreferrer"><ActionIcon name="external-link" />{person.url}</a></Show>
          </address>;
        }}</For>;
      case "Carousel": {
        const path = c.value?.path;
        return <fieldset><legend>{dyn(c.label)}</legend><small>{dyn(c.description)}</small>
          <div class="noeti-carousel"><For each={cardOptions(pointerValue(surface().data, c.options.path))}>{card =>
            <article class="noeti-card">
              <Show when={card.image}>{url => <SafeImage url={url()} alt={card.label} allow={props.allowImage} />}</Show>
              <Show when={card.video}><video controls preload="none" src={card.video} aria-label={card.label} /></Show>
              <Show when={path}>{key => <button type="button" disabled={disabled() || card.disabled} aria-pressed={fields()[key()] === card.value}
                onClick={() => { edit(key(), card.value); if (c.action) void submit(c.id); }}>{card.label}</button>}</Show>
              <Show when={card.url}><a class="noeti-link" aria-disabled={card.disabled} href={card.disabled ? undefined : card.url} target="_blank" rel="noopener noreferrer">{path ? "Open link" : card.label}</a></Show>
              <small>{card.description}</small><Show when={card.badge}><span part="tag">{card.badge}</span></Show>
            </article>}</For></div></fieldset>;
      }
      case "Image":
        return <SafeImage url={dyn(c.url)} alt={dyn(c.alt)} size={c.size} fit={c.fit} aspect={c.aspect} allow={props.allowImage} />;
      case "Badge":
        return <span part="tag" data-tone={c.tone ?? "neutral"}>{dyn(c.label)}</span>;
      case "Column":
      case "Row":
        return <div class={c.component === "Column" ? "noeti-column" : "noeti-row"} data-gap={c.gap} data-align={c.align}
          data-justify={c.justify} data-distribution={c.component === "Row" ? c.distribution ?? "equal" : undefined}
          data-wrap={c.component === "Row" ? c.wrap ?? true : undefined}>
          <For each={c.children}>{(child) => <Node componentId={child} insideButton={p.insideButton} />}</For>
        </div>;
      case "Card":
        return <div class="noeti-card" part="card" data-tone={c.tone} classList={{"noeti-cover": !!c.cover}}>
          <Show when={c.cover}><SafeImage url={dyn(c.cover)} alt="" allow={props.allowImage} partName="cover" /></Show>
          <Node componentId={c.child} insideButton={p.insideButton} />
        </div>;
      case "Sheet": {
        let panel!: HTMLDialogElement;
        return <>
          <button type="button" class="noeti-trigger" aria-haspopup="dialog" disabled={disabled()} onClick={() => panel.showModal()}>{dyn(c.label)}</button>
          <dialog class="noeti-sheet" ref={panel} aria-label={dyn(c.label)}
            onClose={() => { for (const input of panel.querySelectorAll<HTMLInputElement>("input[type=file]")) { input.value = ""; input.dispatchEvent(new Event("change", { bubbles: true })); } }}>
            <header><strong>{dyn(c.label)}</strong><button type="button" aria-label="Close" onClick={() => panel.close()}><ActionIcon name="x" /></button></header>
            <Node componentId={c.child} />
            <Show when={failed()}><p role="alert">Could not save. Try again.</p></Show>
          </dialog>
        </>;
      }
      case "FileField": {
        let input!: HTMLInputElement;
        const [filename, setFilename] = createSignal("");
        function pick(camera: boolean) {
          input.accept = camera ? "image/*" : "image/png,image/jpeg,image/webp,application/pdf";
          if (camera) input.setAttribute("capture", "environment");
          else input.removeAttribute("capture");
          input.click();
        }
        return <fieldset class="noeti-upload" disabled={disabled() || !props.onHostAction}>
          <legend>{dyn(c.label)}</legend>
          <input ref={input} type="file" name={c.id} required={c.required} tabindex="-1" aria-label={dyn(c.label)}
            onChange={() => setFilename(input.files?.[0]?.name ?? "")} />
          <button type="button" onClick={() => pick(false)}>Upload file</button>
          <button type="button" onClick={() => pick(true)}>Take photo</button>
          <Show when={filename()}><small role="status">{filename()}</small></Show>
        </fieldset>;
      }
      case "Framechart": {
        const rows = () => {
          const value = pointerValue(surface().data, c.rows.path);
          return framechartRows(value) ? value : [];
        };
        return <Timeline rows={rows()} label={dyn(c.label)} unit={c.unit}
          selected={(props.selectedFrames ?? selected())[c.id]}
          onSelect={(key) => {
            select({ ...selected(), [c.id]: key });
            props.onSelectedFrameChange?.(c.id, key);
          }} />;
      }
      case "DateTimePicker":
      case "TextField":
      case "NumberField": {
        const name = id + "-" + c.id;
        const path = c.value.path;
        const description = dyn(c.description);
        const label = dyn(c.label);
        if (c.component === "NumberField" && c.stepper) {
          const s = c.stepper;
          const count = () => Number(fields()[path]);
          return <div class="noeti-stepper" role="group" aria-label={label}>
            <span>{label}<Show when={description}><small>{description}</small></Show></span>
            <button type="button" aria-label={"Decrease " + label} disabled={disabled() || count() <= s.min} onClick={() => edit(path,count()-s.step)}>&minus;</button>
            <output>{count()}</output>
            <button type="button" aria-label={"Increase " + label} disabled={disabled() || count() >= s.max} onClick={() => edit(path,count()+s.step)}>+</button>
          </div>;
        }
        const initialNumber = untrack(() => String(fields()[path] ?? ""));
        return <div class="noeti-field">
          <Show when={c.component !== "TextField" || !c.labelHidden}><label for={name}>{label}</label></Show>
          <Show when={description}><small id={name + "-description"}>{description}</small></Show>
          <Show when={c.component === "TextField" && c.variant === "longText"} fallback={
            <input id={name} aria-label={label} aria-describedby={description ? name + "-description" : undefined} required={c.required}
              type={c.component === "DateTimePicker" ? c.variant === "datetime" ? "datetime-local" : c.variant ?? "date" : c.component === "NumberField" ? "number" : "text"} step={c.component === "NumberField" ? "any" : undefined} disabled={disabled()}
              placeholder={c.component === "TextField" ? dyn(c.placeholder) : undefined} value={c.component === "NumberField" ? initialNumber : String(fields()[path] ?? "")}
              onInput={(event) => {
                const input = event.currentTarget.value;
                edit(path, c.component === "NumberField" ? input === "" ? undefined : Number(input) : input);
              }} />
          }><textarea id={name} disabled={disabled()} aria-label={label} aria-describedby={description ? name + "-description" : undefined}
            required={c.required} placeholder={c.component === "TextField" ? dyn(c.placeholder) : undefined} value={String(fields()[path] ?? "")}
            onInput={(event) => edit(path, event.currentTarget.value)} /></Show>
        </div>;
      }
      case "CheckBox":
        return <label class="noeti-check"><input type="checkbox" checked={fields()[c.value.path] === true} disabled={disabled()}
          onChange={(event) => edit(c.value.path, event.currentTarget.checked)} />{dyn(c.label)}<Show when={dyn(c.description)}><small>{dyn(c.description)}</small></Show></label>;
      case "ChoicePicker":
        return <label class="noeti-field">{dyn(c.label)}<small>{dyn(c.description)}</small>
          <select required={c.required} disabled={disabled()} value={String(fields()[c.value.path] ?? "")}
            onChange={(event) => edit(c.value.path, event.currentTarget.value)}>
            <option value="">Choose an option</option>
            <For each={optionsFor(c.options, surface().data) ?? []}>{(option) => <option value={option.value} disabled={option.disabled}>{option.label}</option>}</For>
          </select>
        </label>;
      case "Choice":
      case "MultiSelect": {
        const options = () => optionsFor(c.options, surface().data) ?? [];
        const path = c.value.path;
        const stars = c.component === "Choice" && c.presentation === "stars";
        function checked(option: ChoiceOption) {
          const current = fields()[path];
          return c.component === "Choice" ? current === option.value : Array.isArray(current) && current.includes(option.value);
        }
        function choose(option: ChoiceOption) {
          if (c.component === "Choice") {
            edit(path, option.value);
            if (c.action) void submit(c.id);
            return;
          }
          const picked = new Set(Array.isArray(fields()[path]) ? fields()[path] as string[] : []);
          if (picked.has(option.value)) picked.delete(option.value);
          else picked.add(option.value);
          edit(path, options().map((option) => option.value).filter((value) => picked.has(value)));
        }
        return <fieldset disabled={disabled()} class="noeti-choices" classList={{"noeti-replies": c.id === "root" && c.component === "Choice" && !!c.action && !c.presentation && options().length <= 3}} data-presentation={c.component === "Choice" ? c.presentation : "list"}>
          <legend>{dyn(c.label)}</legend>
          <Show when={dyn(c.description)}><small>{dyn(c.description)}</small></Show>
          <For each={options()}>{(option,index) => <button type="button" class="noeti-option"
            aria-label={stars ? option.label : undefined} data-filled={stars && index() <= options().findIndex(checked)} part="option" data-unavailable={!!option.disabled}
            disabled={option.disabled || disabled() || c.component === "MultiSelect" && !checked(option)
              && options().filter(checked).length >= (c.max ?? options().length)}
            aria-pressed={c.component === "Choice" && c.action ? undefined : checked(option)}
            onClick={() => choose(option)}>
            <Show when={option.image}>{(image) => <SafeImage {...image()} allow={props.allowImage} partName="option-image" />}</Show>
            <Show when={!stars} fallback={<span aria-hidden="true">&#9733;</span>}><span>{option.label}</span></Show><Show when={option.badge}><span part="tag">{option.badge}</span></Show>
            <For each={option.tags}>{(tag) => <span part="tag" data-tone={tag.tone ?? "neutral"}>{tag.label}</span>}</For>
            <Show when={option.description}><small>{option.description}</small></Show>
          </button>}</For>
        </fieldset>;
      }
      case "DatePicker": {
        const dates = () => datesFor(c.dates, surface().data);
        const path = c.value.path;
        const date = () => String(fields()[path] ?? "");
        const label = () => dyn(c.label);
        const selectDate = (value: string) => {
          edit(path, value);
          if (value && c.action) void submit(c.id);
        };
        const allowed = (value: string) => (!c.min || value >= dyn(c.min)) && (!c.max || value <= dyn(c.max));
        return <fieldset disabled={disabled()} class="noeti-choices" data-presentation={c.presentation} part={c.presentation === "strip" ? "date-strip" : undefined}>
          <legend>{label()}</legend>
          <Show when={dyn(c.description)}><small>{dyn(c.description)}</small></Show>
          <Show when={dyn(c.timeZone)}><small>{String(dyn(c.timeZone)).split("/").at(-1)?.replaceAll("_", " ")}</small></Show>
          <Show when={dates()} fallback={<input type="date" aria-label={label()} value={date()} min={dyn(c.min)} max={dyn(c.max)}
            required={c.required} onChange={(event) => {
              const control = event.currentTarget;
              if (control.validity.valid) selectDate(control.value);
            }} />}>
            {(list) => <For each={list()}>{(option) => <button type="button" class="noeti-option" data-unavailable={!!option.disabled || !allowed(option.value)} aria-pressed={date() === option.value}
              disabled={option.disabled || disabled() || !allowed(option.value)} onClick={() => selectDate(option.value)}><time dateTime={option.value}>{dateLabel.format(new Date(option.value))}</time></button>}</For>}
          </Show>
        </fieldset>;
      }
      case "Button": {
        const target = () => action(c.id)?.context.urn;
        const navigation = !c.host && c.action.event.name === "noeti_open_resource";
        const connection = !c.host && c.action.event.name === "noeti_connect_connection";
        const canOpen = () => {
          const urn = target();
          return !replacement() && !props.onSelect && typeof urn === "string" && !!props.onNavigate && props.canNavigate?.(urn) === true;
        };
        const child = surface().components.get(c.child);
        const label = () => child?.component === "Text" ? dyn(child.text) : "Connect";
        return <div class="noeti-button-row" data-align={c.align}>
          <Switch fallback={<button type="button" disabled={navigation ? !canOpen() : disabled() || !!c.host && !props.onHostAction || !action(c.id)}
            data-variant={c.variant} aria-label={c.iconOnly ? label() : undefined}
            onClick={(event) => {
              const urn = target();
              if (navigation && canOpen() && typeof urn === "string") props.onNavigate?.(urn);
              else if (!navigation) void submit(c.id, c.host ? event.currentTarget : undefined);
            }}><Show when={c.icon || c.iconOnly}><ActionIcon name={c.icon} /></Show>
            <Show when={!c.iconOnly}><Node componentId={c.child} insideButton /></Show></button>}>
            <Match when={connection}><Connection
              mount={props.onSelect ? undefined : props.mountConnection} payload={action(c.id)}
              label={label()} fullWidth={c.align === "stretch"} disabled={disabled()} submit={() => { void submit(c.id); }} /></Match>
          </Switch>
        </div>;
      }
      default:
        return <p>Interactive content is unavailable.</p>;
    }
  }

  return <Theme><div class="noeti-surface noeti-theme" data-surface={surface().surfaceId} aria-label="Interactive response" part="surface">
    <Node componentId="root" />
    <Show when={failed()}><p role="alert">Could not submit this response. Check your answer and try again.</p></Show>
  </div></Theme>;
}

const dateLabel = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const buttonPaths: Record<string, string> = {
  "arrow-right": "M5 12h14m-7-7 7 7-7 7",
  check: "m5 12 4 4L19 6",
  send: "m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13",
  "send-horizontal": "m3 3 19 9-19 9 4-9-4-9Zm4 9h15",
  download: "M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5",
  up: "M12 20V4m-7 7 7-7 7 7", stop: "M5 5h14v14H5z",
  plus: "M12 5v14M5 12h14",
  mail: "M3 5h18v14H3V5Zm0 0 9 8 9-8",
  "external-link": "M13 3h8v8m0-8-9 9m7 1v8H3V5h8",
  x: "m6 6 12 12M18 6 6 18",
};
export function ActionIcon(props: { name?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none"
    stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d={buttonPaths[props.name ?? "arrow-right"]} />
  </svg>;
}

function Connection(props: {
  mount: SurfaceProps["mountConnection"]; payload?: UIAction; label: string; fullWidth: boolean; disabled: boolean; submit: () => void;
}) {
  let node!: HTMLElement;
  createEffect(() => {
    if (!props.payload || !props.mount) return;
    const cleanup = props.mount(node, props.payload, props.label, props.fullWidth, props.disabled, props.submit);
    if (cleanup) onCleanup(cleanup);
  });
  return <span ref={node}><Show when={!props.mount}><button disabled>{props.label}</button></Show></span>;
}

export function SafeImage(props: { url: string; alt: string; size?: string; fit?: string; aspect?: string; partName?: string; allow?: (url: URL) => boolean }) {
  const [source] = createResource(() => props.url, async (raw) => {
    if (typeof document === "undefined" || !raw || /[\s\\\x00-\x1f]/u.test(raw) || raw.startsWith("//")) return;
    try {
      const url = new URL(raw, document.baseURI);
      if (url.username || url.password || url.protocol !== "https:" && !(raw.startsWith("/") && url.origin === location.origin)) return;
      if (!(props.allow ? props.allow(url) : url.origin === location.origin)) return;
      const response = await fetch(url, { credentials: "omit", redirect: "error", referrerPolicy: "no-referrer" });
      if (!response.ok) return;
      const data = await response.blob();
      if (!["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"].includes(data.type)) return;
      const bitmap = URL.createObjectURL(data);
      // Track each resolved URL even if the resource changed while fetching.
      if (ended) URL.revokeObjectURL(bitmap);
      else urls.add(bitmap);
      return ended ? undefined : bitmap;
    } catch { /* Render the accessible fallback. */ }
  });
  const urls = new Set<string>();
  let ended = false;
  onCleanup(() => {
    ended = true;
    for (const url of urls) URL.revokeObjectURL(url);
  });
  return <Show when={source()} fallback={<span class="noeti-image-fallback" role="img" aria-label={props.alt} data-size={props.size}>{props.alt}</span>}>{(src) =>
    <img part={props.partName ?? "image"} src={src()} alt={props.alt} data-size={props.size} data-fit={props.fit} data-aspect={props.aspect} loading="lazy" referrerpolicy="no-referrer" />
  }</Show>;
}
