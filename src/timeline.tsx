import { createMemo, For, Show } from "solid-js";
import type { FramechartRow } from "./framechart.js";

const numbers = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 });

function duration(value: number, unit?: string): string {
  if (unit !== "ms") return numbers.format(value) + (unit ? " " + unit : "");
  if (value > 0 && value < 1 && Math.round(value * 1000) < 1000) return Math.round(value * 1000) + " µs";
  if (value < 1000) return Math.round(value) + " ms";
  if (value < 60_000) return (value / 1000).toFixed(value < 10_000 ? 1 : 0) + " s";
  const minutes = Math.floor(value / 60_000);
  if (minutes < 60) {
    const seconds = Math.floor((value % 60_000) / 1000);
    return minutes + "m" + (seconds ? " " + seconds + "s" : "");
  }
  return Math.floor(minutes / 60) + "h" + (minutes % 60 ? " " + minutes % 60 + "m" : "");
}

export function Timeline(props: {
  rows: readonly FramechartRow[];
  label?: string;
  unit?: string;
  selected?: string;
  onSelect: (key?: string) => void;
}) {
  const frames = createMemo(() => props.rows.flatMap((row) => row.frames));
  const start = () => Math.min(...frames().map((frame) => frame.start));
  const range = () => Math.max(...frames().map((frame) => frame.end)) - start();
  const percent = (value: number) => range() ? (value / range()) * 100 : 0;
  const selected = () => frames().find((frame) => frame.key === props.selected);
  return <Show when={props.rows.length} fallback={<p>No intervals recorded.</p>}>
    <figure class="noeti-framechart" part="framechart">
      <div role="table" aria-label={props.label || "Timeline"} part="framechart-table">
        <div class="noeti-framechart-row" aria-hidden="true">
          <span>Name</span>
          <div class="noeti-framechart-axis">
            <span part="framechart-tick">{duration(0, props.unit)}</span>
            <span part="framechart-tick">{duration(range(), props.unit)}</span>
          </div>
        </div>
        <For each={props.rows}>{(row) => <div class="noeti-framechart-row" role="row" aria-label={row.label}>
          <span class="noeti-framechart-label" role="rowheader" title={row.label}
            style={{ "padding-inline-start": Math.min(row.depth ?? 0, 4) * 0.4 + "em" }}>{row.label}</span>
          <div class="noeti-framechart-track" role="cell">
            <For each={row.frames}>{(frame) => <button type="button" data-tone={frame.status}
              aria-label={frame.label + ", " + frame.status + ", " + duration(frame.end - frame.start, props.unit) + ", inspect"}
              aria-pressed={props.selected === frame.key} title={frame.tooltip || frame.label}
              style={{ "inset-inline-start": "min(" + percent(frame.start - start()) + "%, calc(100% - .6em))",
                width: percent(frame.end - frame.start) + "%" }}
              onClick={() => props.onSelect(frame.key === props.selected ? undefined : frame.key)} />}</For>
          </div>
        </div>}</For>
      </div>
      <Show when={selected()}>{(frame) => <section class="noeti-framechart-details" aria-label={frame().label + " details"}>
        <p>{frame().label} · {duration(frame().end - frame().start, props.unit)}</p>
        <Show when={frame().details || frame().tooltip}><p>{frame().details || frame().tooltip}</p></Show>
      </section>}</Show>
    </figure>
  </Show>;
}
