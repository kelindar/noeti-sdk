export type FramechartRow = { key: string; label: string; depth?: number; frames: { key: string; label: string; start: number; end: number; status: string; tooltip?: string; details?: string }[] };

// The same interval contract is used for traces, jobs, and other timelines.
export function framechartRows(value: unknown): value is FramechartRow[] {
  if (!Array.isArray(value) || value.length > 128) return false;
  const rows = new Set<string>();
  const frames = new Set<string>();
  let depth = -1;
  for (const row of value) {
    if (!record(row, ["key", "label", "depth", "frames"]) || !name(row.key) || !name(row.label) || rows.has(row.key)) return false;
    const current = row.depth === undefined ? 0 : row.depth;
    if (typeof current !== "number" || !Number.isInteger(current) || current < 0 || current > 16 || current > depth + 1) return false;
    depth = current;
    rows.add(row.key);
    if (!Array.isArray(row.frames) || !row.frames.length) return false;
    for (const frame of row.frames) {
      if (!record(frame, ["key", "label", "start", "end", "status", "tooltip", "details"]) || !name(frame.key) || !name(frame.label) || frames.has(frame.key)) return false;
      if (typeof frame.start !== "number" || !Number.isFinite(frame.start) || typeof frame.end !== "number" || !Number.isFinite(frame.end) || frame.end < frame.start) return false;
      if (typeof frame.status !== "string" || !["done", "failed", "waiting", "running"].includes(frame.status)) return false;
      if (frame.tooltip !== undefined && typeof frame.tooltip !== "string" || frame.details !== undefined && typeof frame.details !== "string") return false;
      frames.add(frame.key);
      if (frames.size > 128) return false;
    }
  }
  return true;
}

function record(value: unknown, keys: string[]): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) && Object.keys(value).every((key) => keys.includes(key));
}

function name(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}
