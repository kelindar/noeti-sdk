import { framechartRows } from './framechart.js';

export const chatCatalogID = "https://noeti.dev/catalog/chat/v1";
export const chatCatalogSupport = { format: "a2ui", version: "0.9.1", catalogId: chatCatalogID } as const;

export type UIAction = {
  name: string;
  surfaceId: string;
  sourceComponentId: string;
  context: Record<string, unknown>;
  sourceResponseId: string;
  sourceItemId: string;
};

export type UIItem = {
  kind: "ui";
  surface: Surface;
  sourceResponseId: string;
  sourceItemId: string;
};

export function responseIDFromItemID(itemID: string): string {
  const match = /^msg_(.+)_\d+$/.exec(itemID);
  return match ? `resp_${match[1]}` : "";
}

export function uiItem(value: unknown): UIItem | undefined {
  if (!isRecord(value) || value.kind !== "ui" || value.format !== "a2ui" || value.version !== "0.9.1" || typeof value.catalogId !== "string") return;
  const itemID = typeof value.id === "string" ? value.id : "";
  const sourceResponseId = responseIDFromItemID(itemID);
  if (!sourceResponseId || value.catalogId !== chatCatalogID) return;
  if (byteLength(value) > 256 * 1024 || !allowed(value, ["id", "kind", "format", "version", "catalogId", "payload", "sourceResponseId", "sourceItemId", "widget", "type", "status", "role"])) return;
  const surface = parseSurface(value.payload, value.catalogId);
  if (!surface) return;
  return {
    kind: "ui",
    surface,
    sourceResponseId,
    sourceItemId: itemID,
  };
}

type Binding = { path: string };
type DynamicString = string | Binding;
type Tone = "neutral" | "info" | "success" | "warning" | "danger";
type BadgeOption = { label: string; tone?: Tone };
type ImageSpec<T = string> = { url: T; alt: T; size?: "icon" | "thumbnail" | "full"; fit?: "contain" | "cover"; aspect?: "1:1" | "4:3" | "16:9" };
export type DateOption = { value: string; disabled?: boolean };
type RichInput = { id: string; label: DynamicString; description?: DynamicString; value: Binding; required?: boolean };
type Action = { event: { name: string; context?: Record<string, DynamicString | number | boolean> } };
export type ChoiceOption = { label: string; value: string; description?: string; badge?: string; disabled?: boolean; image?: ImageSpec; tags?: BadgeOption[] };
export type MapPosition = { latitude: number; longitude: number; name?: string; address?: string };
export type Contact = { name: string; phone?: string; email?: string; organization?: string; address?: string; url?: string };
const widgetIcons = ["arrow-right", "check", "send", "send-horizontal", "download", "plus", "mail", "external-link", "x"] as const;
export type ListItem = { label: string; description?: string; value?: string };
export type CardOption = Omit<ChoiceOption,"image" | "tags"> & { image?: string; video?: string; url?: string };
export type Component =
  | { id: string; component: "Divider" }
  | { id: string; component: "Icon"; icon: typeof widgetIcons[number] }
  | { id: string; component: "List"; items: { path: string } }
  | { id: string; component: "DateTimePicker"; label: DynamicString; description?: DynamicString; value: { path: string }; variant?: "date" | "time" | "datetime"; required?: boolean }
  | { id: string; component: "Location"; position: { path: string } }
  | { id: string; component: "Contacts"; contacts: { path: string } }
  | { id: string; component: "Link"; url: DynamicString; label: DynamicString }
  | { id: string; component: "Audio" | "Video"; url: DynamicString }
  | { id: string; component: "Carousel"; label: DynamicString; description?: DynamicString; value?: { path: string }; options: { path: string }; required?: boolean; action?: Action }
  | { id: string; component: "Text"; total?: {quantity: Binding; unit: number; suffix?: string}; text: DynamicString; variant?: "h1" | "h2" | "body" | "caption" | "title" | "description" | "label" | "value" }
  | ({ id: string; component: "Image" } & ImageSpec<DynamicString>)
  | { id: string; component: "Badge"; label: DynamicString; tone?: Tone }
  | { id: string; component: "Column"; children: string[]; align?: "start" | "center" | "end" | "stretch"; gap?: "xs" | "sm" | "md" | "lg"; justify?: "start" | "center" | "end" | "between" }
  | { id: string; component: "Row"; children: string[]; align?: "start" | "center" | "end" | "stretch"; gap?: "sm" | "md" | "lg"; justify?: "start" | "center" | "end" | "between"; distribution?: "equal" | "content"; wrap?: boolean }
  | { id: string; component: "Card"; child: string; tone?: "neutral" | "highlight" | "success" | "warning"; cover?: DynamicString }
  | { id: string; component: "Sheet"; child: string; label: DynamicString }
  | { id: string; component: "FileField"; label: DynamicString; required?: boolean }
  | { id: string; component: "Framechart"; rows: { path: string }; label?: DynamicString; unit?: string }
  | { id: string; component: "TextField"; label: DynamicString; description?: DynamicString; value: { path: string }; variant?: "shortText" | "longText"; required?: boolean; placeholder?: DynamicString; labelHidden?: boolean }
  | { id: string; component: "Choice"; label: DynamicString; description?: DynamicString; value: { path: string }; options: Binding; required?: boolean; action?: Action; presentation?: "list" | "card" | "chips" | "stars" | "segmented" }
  | { id: string; component: "ChoicePicker"; label: DynamicString; description?: DynamicString; value: { path: string }; options: ChoiceOption[] | Binding; required?: boolean }
  | (RichInput & { component: "MultiSelect"; options: ChoiceOption[] | Binding; min?: number; max?: number })
  | (RichInput & { component: "DatePicker"; dates?: DateOption[] | Binding; min?: DynamicString; max?: DynamicString; timeZone?: DynamicString; presentation?: "calendar" | "strip"; action?: Action })
  | { id: string; component: "NumberField"; stepper?: { min: number; max: number; step: number }; label: DynamicString; description?: DynamicString; value: Binding; required?: boolean }
  | { id: string; component: "CheckBox"; label: DynamicString; description?: DynamicString; value: { path: string }; required?: boolean }
  | { id: string; component: "Button"; host?: boolean; child: string; variant?: "default" | "primary" | "borderless" | "row"; align?: "start" | "center" | "end" | "stretch"; icon?: "arrow-right" | "check" | "send" | "send-horizontal" | "download" | "plus" | "mail" | "external-link" | "x"; iconOnly?: boolean; action: Action };
export type Surface = {
  surfaceId: string;
  catalogId?: string;
  components: Map<string, Component>;
  data: unknown;
};

export function parseSurface(payload: unknown, catalogId: string): Surface | undefined {
  if (catalogId !== chatCatalogID) return;
  if (!Array.isArray(payload) || payload.length !== 3 || jsonDepth(payload) > 16 || byteLength(payload) > 256 * 1024) return;
  if (!payload.every((event) => isRecord(event) && event.version === "v0.9.1" && Object.keys(event).length === 2)) return;
  const [created, updated, data] = payload as Record<string, unknown>[];
  if (!isRecord(created?.createSurface) || !isRecord(updated?.updateComponents) || !isRecord(data?.updateDataModel)) return;

  const createdSurface = created.createSurface;
  const updates = updated.updateComponents;
  const model = data.updateDataModel;
  const surfaceId = createdSurface.surfaceId;
  if (typeof surfaceId !== "string" || !validName(surfaceId) || surfaceId !== updates.surfaceId || surfaceId !== model.surfaceId || createdSurface.catalogId !== catalogId) return;
  if (!allowed(createdSurface, ["surfaceId", "catalogId", "sendDataModel"]) || !allowed(updates, ["surfaceId", "components"]) || !allowed(model, ["surfaceId", "path", "value"])) return;
  if (model.path !== "/" || !Array.isArray(updates.components) || updates.components.length < 1 || updates.components.length > 128 || !isRecord(model.value) || createdSurface.sendDataModel !== undefined && createdSurface.sendDataModel !== false) return;

  const components = new Map<string, Component>();
  for (const candidate of updates.components) {
    if (!isRecord(candidate) || typeof candidate.id !== "string" || !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(candidate.id) || typeof candidate.component !== "string" || components.has(candidate.id)) return;
    if (!validateComponent(candidate)) return;
    components.set(candidate.id, candidate);
  }
  if (!components.has("root")) return;
  const editable = new Set<string>();
  for (const component of components.values()) {
    const refs = componentChildren(component);
    if (refs.some((id) => !components.has(id))) return;
    if (component.component === "Button" && component.iconOnly && components.get(component.child)?.component !== "Text") return;
    if (isForm(component)) {
      const path = component.value.path;
      if (editable.has(path) || !validateInitial(component, model.value)) return;
      editable.add(path);
    }
    if (component.component === "Text" && typeof component.text !== "string" && typeof pointerValue(model.value, component.text.path) !== "string") return;
    if (component.component === "Carousel" && !component.value) {
      const cards = cardOptions(pointerValue(model.value, component.options.path));
      if (!cards || !resolveText(component.label, model.value)?.trim() || cards.some(card => !card.url)) return;
    }
    if (component.component === "List" && !validList(pointerValue(model.value, component.items.path))) return;
    if (component.component === "Framechart" && (!framechartRows(pointerValue(model.value, component.rows.path)) || component.label !== undefined && typeof component.label !== "string" && typeof pointerValue(model.value, component.label.path) !== "string")) return;
    if (component.component === "Location" && !validPosition(pointerValue(model.value, component.position.path))) return;
    if (component.component === "Contacts" && !validContacts(pointerValue(model.value, component.contacts.path))) return;
    if (component.component === "Link" || component.component === "Audio" || component.component === "Video") {
      const url = typeof component.url === "string" ? component.url : pointerValue(model.value, component.url.path);
      if (!httpsURL(url)) return;
      if (component.component === "Link") {
        const label = typeof component.label === "string" ? component.label : pointerValue(model.value, component.label.path);
        if (typeof label !== "string" || !label.trim()) return;
      }
    }
    if (component.component === "Text" && component.total && typeof pointerValue(model.value, component.total.quantity.path) !== "number") return;
    if ((component.component === "Sheet" || component.component === "FileField") && !resolveText(component.label, model.value)?.trim()) return;
    if (component.component === "Card" && component.cover !== undefined && !imageURL(resolveText(component.cover, model.value) ?? "")) return;
    if (component.component === "Image") {
      const url = typeof component.url === "string" ? component.url : pointerValue(model.value, component.url.path);
      const alt = typeof component.alt === "string" ? component.alt : pointerValue(model.value, component.alt.path);
      if (typeof url !== "string" || !imageURL(url) || typeof alt !== "string" || !alt.trim()) return;
    }
    if (component.component === "Badge" && !badgeLabel(resolveText(component.label, model.value))) return;
    if (isForm(component) && !resolveText(component.label, model.value)?.trim()) return;
    if (isForm(component) && binding(component.description) && typeof pointerValue(model.value, component.description.path) !== "string") return;
    if (component.component === "TextField" && binding(component.placeholder) && typeof pointerValue(model.value, component.placeholder.path) !== "string") return;
    if ((component.component === "Button" || component.component === "Choice" || component.component === "Carousel" || component.component === "DatePicker") && component.action) {
      const context = Object.values(component.action.event.context ?? {});
      if (component.component === "DatePicker" && !context.some((entry) => binding(entry) && entry.path === component.value.path)) return;
      for (const value of context) {
        if (binding(value) && pointerValue(model.value, value.path) === undefined) return;
      }
    }
  }
  if (!validComponentTree(components)) return;
  return { surfaceId, catalogId, components, data: model.value };
}

export function pointerValue(model: unknown, path: string): unknown {
  if (!validPointer(path)) return undefined;
  let value = model;
  for (const segment of path.slice(1).split("/")) {
    const key = segment.replace(/~1/g, "/").replace(/~0/g, "~");
    if (!isRecord(value) && !Array.isArray(value)) return undefined;
    if (!Object.hasOwn(value, key) || Array.isArray(value) && !/^(0|[1-9][0-9]*)$/.test(key)) return undefined;
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}

export function textGroup(components: Iterable<Component>, path: string, data: unknown) {
  if (!isRecord(data) || !Object.keys(data).length) return;
  const inputs = new Map<string, Extract<Component, { component: "TextField" }>>();
  for (const component of components) {
    if (component.component === "TextField") inputs.set(component.value.path, component);
  }
  const group = [];
  for (const [name, initial] of Object.entries(data)) {
    const child = path + "/" + name.replaceAll("~", "~0").replaceAll("/", "~1");
    const input = inputs.get(child);
    if (!input || typeof initial !== "string") return;
    group.push({ name, child, initial, required: input.required });
  }
  return group;
}

export function actionValues(surface: Surface, componentID: string, fields: Record<string, unknown>): { name: string; context: Record<string, unknown> } | undefined {
  const button = surface.components.get(componentID);
  if (!button || (button.component !== "Button" && button.component !== "Choice" && button.component !== "Carousel" && button.component !== "DatePicker") || !button.action) return;

  const editable = new Map([...surface.components.values()].filter(isForm).map((field) => [field.value.path, field]));
  const context: Record<string, unknown> = Object.create(null);
  for (const [key, source] of Object.entries(button.action.event.context ?? {})) {
    if (!binding(source)) {
      context[key] = source;
      continue;
    }
    const field = editable.get(source.path);
    const initial = pointerValue(surface.data, source.path);
    if (!field) {
      if (isRecord(initial)) {
        const group = textGroup(surface.components.values(), source.path, initial);
        if (!group) return;
        const address: Record<string,string> = Object.create(null);
        for (const child of group) {
          const text = Object.hasOwn(fields, child.child) ? fields[child.child] : child.initial;
          if (typeof text !== "string" || child.required && !text.trim()) return;
          address[child.name] = text;
        }
        context[key] = address;
        continue;
      }
      if (initial === undefined) return;
      context[key] = initial;
      continue;
    }
    const value = Object.hasOwn(fields, source.path) ? fields[source.path] : initial;
    const activatedDate = button.component === "DatePicker" && button.id === field.id;
    if (activatedDate && !value || !validInput(field, surface.data, value, true)) return;
    if (!field.required && value === "" && !Object.hasOwn(fields, source.path)) continue;
    context[key] = value;
  }
  const action = { name: button.action.event.name, context };
  if (byteLength(action) <= 64 * 1024) return action;
}

function validName(value: string) {
  return /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(value);
}

function validateInitial(field: FormComponent, model: unknown) {
  return validInput(field, model, pointerValue(model, field.value.path), false);
}

function validInput(field: FormComponent, model: unknown, value: unknown, submitted: boolean): boolean {
  switch (field.component) {
    case "DateTimePicker": return validDateTime(value, field.variant) && (!submitted || !field.required || value !== "");
    case "NumberField": {
      const s = field.stepper;
      return typeof value === "number" && Number.isFinite(value) &&
        (!s || Number.isInteger(value) && value >= s.min && value <= s.max && (value - s.min) % s.step === 0);
    }
    case "CheckBox": return typeof value === "boolean";
    case "Carousel":
    case "Choice":
    case "ChoicePicker":
    case "MultiSelect": {
      const options = field.component === "Carousel" ? cardOptions(pointerValue(model, field.options.path)) : optionsFor(field.options, model);
      if (!options) return false;
      if (field.component !== "MultiSelect") {
        return typeof value === "string" && (value === "" ? !submitted || !field.required : options.some((option) =>
          option.value === value && !option.disabled));
      }
      const minimum = Math.max(field.required ? 1 : 0, field.min ?? 0);
      const maximum = field.max ?? options.length;
      if (maximum > options.length || minimum > maximum || minimum > options.filter((option) => !option.disabled).length) return false;
      if (!Array.isArray(value) || value.length > maximum || submitted && value.length < minimum) return false;
      let last = -1;
      for (const selected of value) {
        const index = options.findIndex((option) => option.value === selected && !option.disabled);
        if (index <= last) return false;
        last = index;
      }
      return true;
    }
    case "DatePicker": {
      const min = resolveText(field.min, model) ?? "";
      const max = resolveText(field.max, model) ?? "";
      if (field.min !== undefined && !validDate(min) || field.max !== undefined && !validDate(max) || max && max < min) return false;
      const zone = resolveText(field.timeZone, model);
      if (field.timeZone !== undefined && (!zone || !validTimeZone(zone))) return false;
      const dates = datesFor(field.dates, model);
      if ((!dates && (field.dates !== undefined || field.presentation === "strip")) || dates?.some(({ value }) => !dateInRange(value, min, max))) return false;
      return typeof value === "string" && (value === "" ? !submitted || !field.required :
        dateInRange(value, min, max) && (!dates || dates.some((option) => option.value === value && !option.disabled)));
    }
    default: return typeof value === "string" && (!submitted || !field.required || Boolean(value.trim()));
  }
}

function resolveText(value: DynamicString | undefined, model: unknown) {
  const text = binding(value) ? pointerValue(model, value.path) : value;
  if (typeof text === "string") return text;
}

function badgeLabel(value: unknown): value is string {
  return typeof value === "string" && Boolean(value.trim()) && [...value].length <= 48;
}

function validDate(date: string) {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date) || date.startsWith("0000-")) return false;
  const parsed = new Date(date + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

function dateInRange(date: string, min: string, max: string) {
  return validDate(date) && date >= min && (max === "" || date <= max);
}

function validTimeZone(zone: string) {
  if (zone === "Local" || !/^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+)*$/.test(zone)) return false;
  try { new Intl.DateTimeFormat("en", { timeZone: zone }); return true; }
  catch { return false; }
}

export function datesFor(value: Binding | DateOption[] | undefined, model: unknown): DateOption[] | undefined {
  const values = binding(value) ? pointerValue(model, value.path) : value;
  if (!Array.isArray(values) || values.length === 0 || values.length > 128) return;
  const seen = new Set<string>();
  for (const option of values) {
    if (!isRecord(option) || !allowed(option, ["value", "disabled"]) || typeof option.value !== "string" || !validDate(option.value) || seen.has(option.value) || !optionalBoolean(option.disabled)) return;
    seen.add(option.value);
  }
  return values;
}

export function optionsFor(value: Binding | ChoiceOption[], model: unknown) {
  return choiceOptions(binding(value) ? pointerValue(model, value.path) : value);
}

const tones = ["neutral", "info", "success", "warning", "danger"];
const imageSizes = ["icon", "thumbnail", "full"];
const imageFits = ["contain", "cover"];
const imageAspects = ["1:1", "4:3", "16:9"];

function validateComponent(component: Record<string, unknown>): component is Component {
  const required = (key: string, kind: "string" | "object" | "array") => kind === "array" ? Array.isArray(component[key]) : typeof component[key] === kind;
  switch (component.component) {
    case "Location": return allowed(component, ["id", "component", "position"]) && binding(component.position);
    case "Contacts": return allowed(component, ["id", "component", "contacts"]) && binding(component.contacts);
    case "Link": return allowed(component, ["id", "component", "url", "label"]) && dynamicString(component.url) && dynamicString(component.label);
    case "Audio": case "Video": return allowed(component, ["id", "component", "url"]) && dynamicString(component.url);
    case "Divider": return allowed(component, ["id", "component"]);
    case "Icon": return allowed(component, ["id", "component", "icon"]) && component.icon !== undefined && optionalOneOf(component.icon, widgetIcons);
    case "List": return allowed(component, ["id", "component", "items"]) && binding(component.items);
    case "DateTimePicker": return allowed(component, [...inputKeys, "variant"]) && inputShape(component) && optionalOneOf(component.variant, ["date","time","datetime"]);
    case "Carousel": return allowed(component, [...inputKeys, "options", "action"]) && binding(component.options) &&
      (component.value === undefined ? component.action === undefined && component.required === undefined && dynamicString(component.label) &&
        (component.description === undefined || dynamicString(component.description)) : inputShape(component) && (component.action === undefined || validAction(component.action)));
    case "Text": {
      const t = component.total;
      if (t !== undefined && (!isRecord(t) || !allowed(t, ["quantity","unit","suffix"]) || !binding(t.quantity) ||
        typeof t.unit !== "number" || !(t.unit >= 0 && t.unit <= 1e6) || t.suffix !== undefined && typeof t.suffix !== "string")) return false;
      return allowed(component, ["id", "component", "text", "variant","total"]) && (typeof component.text === "string" || binding(component.text)) && optionalOneOf(component.variant, ["h1", "h2", "body", "caption", "title", "description", "label", "value"]);
    }
    case "Image":
      return allowed(component, ["id", "component", "url", "alt", "size", "fit", "aspect"]) &&
        optionalOneOf(component.size, imageSizes) && optionalOneOf(component.fit, imageFits) &&
        optionalOneOf(component.aspect, imageAspects) && dynamicString(component.url) && dynamicString(component.alt);
    case "Badge":
      return allowed(component, ["id", "component", "label", "tone"]) && dynamicString(component.label) && optionalOneOf(component.tone, tones);
    case "DatePicker":
      return allowed(component, [...inputKeys, "dates", "min", "max", "timeZone", "presentation", "action"]) &&
        inputShape(component) && optionalOneOf(component.presentation, ["strip", "calendar"]) &&
        ["min", "max", "timeZone"].every((key) => component[key] === undefined || dynamicString(component[key])) &&
        (component.action === undefined || validAction(component.action));
    case "MultiSelect":
      return allowed(component, [...inputKeys, "options", "min", "max"]) && inputShape(component) &&
        [component.min, component.max].every((bound) => bound === undefined || typeof bound === "number" && Number.isInteger(bound) && bound >= 0 && bound <= 128);
    case "Column": case "Row": return allowed(component, ["id", "component", "children", "align", "gap", "justify", ...(component.component === "Row" ? ["distribution", "wrap"] : [])]) && required("children", "array") && (component.children as unknown[]).length > 0 && (component.children as unknown[]).every((id) => typeof id === "string") && optionalOneOf(component.align, ["start", "center", "end", "stretch"]) && optionalOneOf(component.gap, component.component === "Row" ? ["sm", "md", "lg"] : ["xs", "sm", "md", "lg"]) && optionalOneOf(component.justify, ["start", "center", "end", "between"]) && (component.component !== "Row" || optionalOneOf(component.distribution, ["equal", "content"]) && optionalBoolean(component.wrap));
    case "Sheet": return allowed(component, ["id","component","child","label"]) && required("child","string") && dynamicString(component.label);
    case "FileField": return allowed(component, ["id","component","label","required"]) && dynamicString(component.label) && optionalBoolean(component.required);
    case "Card": return allowed(component, ["id","component","child","tone","cover"]) && required("child","string") &&
      optionalOneOf(component.tone, ["neutral","success","warning","highlight"]) && (component.cover === undefined || dynamicString(component.cover));
    case "Framechart": return allowed(component, ["id", "component", "rows", "label", "unit"]) && binding(component.rows) && (component.label === undefined || dynamicString(component.label)) && (component.unit === undefined || typeof component.unit === "string" && [...component.unit].length <= 16);
    case "TextField": return allowed(component, ["id", "component", "label", "description", "value", "variant", "required", "placeholder", "labelHidden"]) && dynamicString(component.label) && (component.description === undefined || dynamicString(component.description)) && binding(component.value) && optionalOneOf(component.variant, ["shortText", "longText"]) && optionalBoolean(component.required) && optionalBoolean(component.labelHidden) && (component.placeholder === undefined || dynamicString(component.placeholder));
    case "Choice":
      return allowed(component, [...inputKeys, "options", "action", "presentation"]) &&
        inputShape(component) && binding(component.options) && optionalOneOf(component.presentation, ["list", "card", "chips","stars","segmented"]) &&
        (component.action === undefined || validAction(component.action));
    case "NumberField": {
      const s = component.stepper;
      return allowed(component, [...inputKeys, "stepper"]) && inputShape(component) &&
        (s === undefined || isRecord(s) && allowed(s, ["min","max","step"]) && typeof s.min === "number" && typeof s.max === "number" &&
        typeof s.step === "number" && [s.min,s.max,s.step].every(Number.isInteger) && s.min >= 0 && s.max <= 1e6 &&
        s.max > s.min && s.step > 0 && (s.max-s.min) % s.step === 0);
    }
    case "CheckBox": return allowed(component, ["id", "component", "label", "description", "value", "required"]) && dynamicString(component.label) && (component.description === undefined || dynamicString(component.description)) && binding(component.value) && optionalBoolean(component.required);
    case "ChoicePicker":
      return allowed(component, [...inputKeys, "options"]) && inputShape(component);
    case "Button": return allowed(component, ["id", "component", "child", "variant", "align", "icon", "iconOnly", "action","host"]) && optionalBoolean(component.host) && required("child", "string") && optionalOneOf(component.variant, ["default", "primary", "borderless","row"]) && optionalOneOf(component.align, ["start", "center", "end", "stretch"]) && optionalOneOf(component.icon, ["arrow-right", "check", "send", "send-horizontal", "download", "plus", "mail", "external-link", "x"]) && optionalBoolean(component.iconOnly) && (!component.iconOnly || component.icon !== undefined) && validAction(component.action);
    default: return false;
  }
}

const inputKeys = ["id", "component", "label", "description", "value", "required"];

function inputShape(value: Record<string, unknown>) {
  return dynamicString(value.label) && (value.description === undefined || dynamicString(value.description)) &&
    binding(value.value) && optionalBoolean(value.required);
}

function validAction(value: unknown): value is Action {
  if (!isRecord(value) || !allowed(value, ["event"]) || !isRecord(value.event) || !allowed(value.event, ["name", "context"])) return false;
  const { name, context } = value.event;
  if (typeof name !== "string" || !validName(name) || /approv|deny|reject/.test(name.toLowerCase().replace(/[-_]/g, ""))) return false;
  return context === undefined || isRecord(context) && Object.entries(context).every(([key, entry]) =>
    validName(key) && (dynamicString(entry) || typeof entry === "number" && Number.isFinite(entry) || typeof entry === "boolean"));
}

function validList(value: unknown): value is ListItem[] {
  return Array.isArray(value) && value.length >= 1 && value.length <= 128 && value.every((item: unknown) =>
    isRecord(item) && allowed(item, ["label", "description", "value"])
    && typeof item.label === "string" && item.label.trim()
    && (item.description === undefined || typeof item.description === "string")
    && (item.value === undefined || typeof item.value === "string"));
}

function validDateTime(value: unknown, variant = "date"): boolean {
  if (value === "") return true;
  if (typeof value !== "string") return false;
  if (variant === "time") return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  if (variant === "datetime") return value.length === 16 && value[10] === "T" && validDateTime(value.slice(0, 10)) && validDateTime(value.slice(11), "time");
  return validDate(value);
}

function validPosition(value: unknown): value is MapPosition {
  return isRecord(value) && allowed(value, ["latitude", "longitude", "name", "address"])
    && typeof value.latitude === "number" && Math.abs(value.latitude) <= 90
    && typeof value.longitude === "number" && Math.abs(value.longitude) <= 180
    && (value.name === undefined || typeof value.name === "string" && Boolean(value.name.trim()))
    && (value.address === undefined || typeof value.address === "string" && Boolean(value.address.trim()));
}

function validContacts(value: unknown): value is Contact[] {
  return Array.isArray(value) && value.length >= 1 && value.length <= 20 && value.every((entry: unknown) =>
    isRecord(entry) && allowed(entry, ["name", "phone", "email", "organization", "address", "url"])
    && Object.values(entry).every((field) => typeof field === "string" && field.trim())
    && entry.name && (entry.phone || entry.email || entry.address || entry.url)
    && (entry.url === undefined || httpsURL(entry.url)));
}

function httpsURL(value: unknown): value is string {
  return typeof value === "string" && /^https:\/\//i.test(value) && imageURL(value);
}

export function cardOptions(value: unknown) { return checkedOptions(value, true) as CardOption[] | undefined; }
export function choiceOptions(value: unknown) { return checkedOptions(value, false) as ChoiceOption[] | undefined; }

function checkedOptions(value: unknown, cards: boolean) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 128) return;
  const seen = new Set<string>();
  const keys = ["label", "value", "description", "badge", "disabled"];
  if (cards && (value.length < 2 || value.length > 10)) return;
  keys.push("image", ...(cards ? ["video", "url"] : ["tags"]));
  for (const option of value) {
    if (!isRecord(option) || !allowed(option, keys) || typeof option.label !== "string" || !option.label.trim() ||
        typeof option.value !== "string" || !option.value.trim() || seen.has(option.value) || !optionalBoolean(option.disabled) ||
        option.description !== undefined && typeof option.description !== "string" || option.badge !== undefined && typeof option.badge !== "string") return;
    if (cards && ((option.image === undefined) === (option.video === undefined) || !httpsURL(option.image ?? option.video) || option.url !== undefined && !httpsURL(option.url))) return;
    if (!cards && option.image !== undefined && !validOptionImage(option.image)) return;
    if (option.tags !== undefined && (!Array.isArray(option.tags) || option.tags.length > 4 || !option.tags.every(validTag))) return;
    seen.add(option.value);
  }
  return value;
}

function validOptionImage(image: unknown) {
  return isRecord(image) && allowed(image, ["url", "alt", "size", "fit", "aspect"]) && typeof image.url === "string" &&
    typeof image.alt === "string" && Boolean(image.alt.trim()) && imageURL(image.url) && optionalOneOf(image.size, imageSizes) &&
    optionalOneOf(image.fit, imageFits) && optionalOneOf(image.aspect, imageAspects);
}

function validTag(tag: unknown) {
  return isRecord(tag) && allowed(tag, ["label", "tone"]) && badgeLabel(tag.label) && optionalOneOf(tag.tone, tones);
}

function imageURL(value: string): boolean {
  if (!value || /[\s\p{White_Space}\p{Cc}\\]/u.test(value)) return false;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  if (!/^https?:\/\/[^/?#@]+(?:[/?#]|$)/i.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.host) && !url.username && !url.password;
  } catch { return false; }
}

function validComponentTree(components: Map<string, Component>) {
  const visited = new Set<string>();
  function visit(id: string, depth: number, insideButton = false): boolean {
    if (depth >= 16 || visited.has(id)) return false;
    const component = components.get(id);
    if (!component) return false;
    if (insideButton && (component.component === "Sheet" || component.component === "FileField" || component.component === "DatePicker" || component.component === "DateTimePicker" || component.component === "MultiSelect" || component.component === "Location" || component.component === "Contacts" || component.component === "Carousel" || component.component === "Link" || component.component === "Video" || component.component === "Audio")) return false;
    visited.add(id);
    const refs = componentChildren(component);
    for (const child of refs) if (!visit(child, depth + 1, insideButton || component.component === "Button")) return false;
    return true;
  }
  return visit("root", 0) && visited.size === components.size;
}

function componentChildren(component: Component): string[] {
  if (component.component === "Column" || component.component === "Row") return component.children;
  if (component.component === "Sheet" || component.component === "Card" || component.component === "Button") return [component.child];
  return [];
}

type FormComponent = Extract<Component, { value?: Binding }> & { value: Binding };
function isForm(item: Component): item is FormComponent { return "value" in item && !!item.value; }

function allowed(value: Record<string, unknown>, keys: string[]) {
  return Object.keys(value).every((key) => keys.includes(key));
}

function binding(value: unknown): value is { path: string } {
  return isRecord(value) && Object.keys(value).length === 1 && typeof value.path === "string" && validPointer(value.path);
}

function validPointer(path: string) { return path.startsWith("/") && /^(?:\/(?:[^~/]|~[01])*)*$/.test(path); }

function dynamicString(value: unknown): boolean { return typeof value === "string" || binding(value); }
function optionalBoolean(value: unknown) { return value === undefined || typeof value === "boolean"; }
function optionalOneOf(value: unknown, values: readonly string[]) { return value === undefined || (typeof value === "string" && values.includes(value)); }
function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value); }
function byteLength(value: unknown) { return new TextEncoder().encode(JSON.stringify(value)).byteLength; }
function jsonDepth(value: unknown, depth = 0): number {
  if (depth > 16) return depth;
  if (value === null || typeof value !== "object") return depth;
  const values = Array.isArray(value) ? value : Object.values(value);
  let max = depth;
  for (const child of values) {
    max = Math.max(max, jsonDepth(child, depth + 1));
    if (max > 16) return max;
  }
  return max;
}
