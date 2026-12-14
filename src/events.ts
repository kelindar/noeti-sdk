import type { BaseEvent } from "./agui.js";
import { uiItem, type UIItem } from "./catalog.js";

export type ChatEvent =
  | { kind: "start"; threadId: string }
  | { kind: "text"; id?: string; delta: string }
  | { kind: "activity"; metadata: Record<string, unknown> }
  | { kind: "widget"; id?: string; item?: UIItem }
  | { kind: "finish"; responseId?: string; cancelled: boolean; savedForStaff: boolean }
  | { kind: "error"; message: string };

export function decodeAGUIEvent(event: BaseEvent): ChatEvent | undefined {
  const wire = event as unknown as Record<string, unknown>;
  switch (event.type) {
    case "RUN_STARTED":
      return { kind: "start", threadId: typeof wire.threadId === "string" ? wire.threadId : "" };
    case "TEXT_MESSAGE_CONTENT":
      if (typeof wire.delta === "string") {
        return { kind: "text", id: typeof wire.messageId === "string" ? wire.messageId : undefined, delta: wire.delta };
      }
      break;
    case "ACTIVITY_SNAPSHOT": {
      const metadata = record(wire.content);
      if (metadata) return { kind: "activity", metadata };
      break;
    }
    case "CUSTOM": {
      if (wire.name !== "llmux.item") break;
      const rich = record(wire.value);
      if (!rich) break;
      return { kind: "widget", id: typeof rich.id === "string" ? rich.id : undefined, item: uiItem({ ...rich, kind: "ui" }) };
    }
    case "RUN_FINISHED": {
      const result = record(wire.result);
      const metadata = record(result?.metadata);
      const response = metadata?.response;
      const responseId = result?.responseId ?? metadata?.responseId ?? (typeof response === "string" ? response : record(response)?.id);
      return {
        kind: "finish",
        responseId: typeof responseId === "string" ? responseId : undefined,
        cancelled: record(wire.outcome)?.type === "cancelled",
        savedForStaff: metadata?.disposition === "saved_for_staff",
      };
    }
    case "RUN_ERROR":
      return { kind: "error", message: typeof wire.message === "string" ? wire.message : "The response failed." };
  }
  return undefined;
}

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}
