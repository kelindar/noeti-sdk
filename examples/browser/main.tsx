import { render } from "solid-js/web";
import { createSignal, Show } from "solid-js";
import { uiItem, type UIAction } from "@kelindar/noeti-sdk";
import { Surface, type HostAction, type SurfaceProps } from "@kelindar/noeti-sdk/solid";
import "@kelindar/noeti-sdk/web";
import fixtures from "../../catalog/conformance.json";

const mode = new URLSearchParams(location.search).get("mode");
const host = document.querySelector<HTMLElement>("#host")!;
if (!mode) {
  const element = document.createElement("noeti-chat");
  element.setAttribute("endpoint", "/api/chat");
  host.append(element);
} else {
  const params = new URLSearchParams(location.search);
  const cards = params.has("visit") ? ["visit controls"] : params.has("rating") ? ["rating and appearance"] : params.has("carousel") ? ["shared carousel"] : ["two enabled equipment choices", "leap day availability", "available time slots", "review and confirm"];
  const [step, next] = createSignal(0);
  const model = () => {
    if (step() >= cards.length) return undefined;
    const fixture = fixtures.find((entry) => entry.name === cards[step()]);
    return uiItem({ ...fixture?.surface, id: "msg_fixture_" + step() });
  };
  const send = (action: UIAction) => {
    const output = document.querySelector("body > output") ?? document.body.appendChild(document.createElement("output"));
    output.textContent = JSON.stringify(action);
    next(step() + 1);
    if (step() === cards.length) host.textContent = "Confirmed";
  };
  const watch: SurfaceProps["watchSurface"] = (_, apply) => {
    const listener = (e: Event) => apply((e as CustomEvent).detail);
    window.addEventListener("visit-status", listener);
    return () => window.removeEventListener("visit-status", listener);
  };
  function handle({name, files, context}: HostAction) {
    host.dataset.action = JSON.stringify({ name, context, file: files.upload?.name });
    if (name !== "savePass") return;
    const payload = structuredClone(fixtures.find(f => f.name === "visit controls")!.surface.payload);
    const components: unknown[] = payload[1].updateComponents!.components;
    components.splice(0, components.length,
      { id: "root", component: "Card", tone: "success", child: "saved" },
      { id: "saved", component: "Text", variant: "title", text: "Gate pass saved" });
    return { revision: 1, payload };
  }
  if (mode === "solid") {
    document.body.dataset.theme = "warm";
    render(() => <Show when={model()}>{(item) => <Surface item={item()} onAction={send} onHostAction={handle} watchSurface={watch} actionable />}</Show>, host);
  } else {
    const element = document.createElement("noeti-surface");
    host.append(element);
    element.onAction = (action) => {
      send(action);
      element.item = model();
    };
    element.onHostAction = handle;
    element.watchSurface = watch;
    element.actionable = true;
    element.item = model();
  }
}
