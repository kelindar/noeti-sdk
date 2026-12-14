import { render } from "solid-js/web";
import { createSignal, Show } from "solid-js";
import { uiItem, type UIAction } from "@kelindar/noeti-sdk";
import { Surface } from "@kelindar/noeti-sdk/solid";
import "@kelindar/noeti-sdk/web";
import fixtures from "../../catalog/conformance.json";

const mode = new URLSearchParams(location.search).get("mode");
const host = document.querySelector<HTMLElement>("#host")!;
if (!mode) {
  const element = document.createElement("noeti-chat");
  element.setAttribute("endpoint", "/api/chat");
  host.append(element);
} else {
  const cards = new URLSearchParams(location.search).has("carousel") ? ["shared carousel"] : ["two enabled equipment choices", "leap day availability", "available time slots", "review and confirm"];
  const [step, next] = createSignal(0);
  const model = () => {
    if (step() >= cards.length) return undefined;
    const fixture = fixtures.find((entry) => entry.name === cards[step()]);
    return uiItem({ ...fixture?.surface, id: "msg_fixture_" + step() });
  };
  const send = (action: UIAction) => {
    const output = document.querySelector("output") ?? document.body.appendChild(document.createElement("output"));
    output.textContent = JSON.stringify(action);
    next(step() + 1);
    if (step() === cards.length) host.textContent = "Confirmed";
  };
  if (mode === "solid") {
    document.body.dataset.theme = "warm";
    render(() => <Show when={model()}>{(item) => <Surface item={item()} onAction={send} actionable />}</Show>, host);
  } else {
    const element = document.createElement("noeti-surface");
    host.append(element);
    element.onAction = (action) => {
      send(action);
      element.item = model();
    };
    element.actionable = true;
    element.item = model();
  }
}
