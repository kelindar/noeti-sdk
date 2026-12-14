import { HttpAgent, type BaseEvent, type RunAgentInput } from "@ag-ui/client";
import { chatCatalogSupport, type UIAction } from "./catalog.js";

export type { BaseEvent, RunAgentInput } from "@ag-ui/client";

export class ChatError extends Error {
  constructor(public readonly status: number, message: string, public readonly body?: unknown) {
    super(message);
    this.name = "ChatError";
  }

  static async from(response: Response): Promise<ChatError> {
    const raw = await response.text();
    let body: { error?: { message?: string }; message?: string } | undefined;
    try { body = JSON.parse(raw); } catch { /* plain-text proxy response */ }
    return new ChatError(response.status, body?.error?.message || body?.message || raw || response.statusText, body);
  }
}
export type Fetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export type AGUITurn = {
  endpoint: string;
  fetch?: Fetch;
  catalogSupport?: typeof chatCatalogSupport | { format: "a2ui"; version: "0.9.1"; catalogId: string };
  threadID: string;
  model?: string;
  requestID: string;
  previousResponseID?: string;
  task?: string;
  message?: RunAgentInput["messages"][number];
  action?: UIAction;
  signal: AbortSignal;
  onEvent: (event: BaseEvent) => void;
};

type CurrentTurnInput = Parameters<HttpAgent["run"]>[0];

class CurrentTurnAgent extends HttpAgent {
  constructor(
    config: ConstructorParameters<typeof HttpAgent>[0],
    private readonly turnMessages: CurrentTurnInput["messages"],
  ) {
    super(config);
  }

  protected override requestInit(input: CurrentTurnInput): RequestInit {
    return super.requestInit({ ...input, messages: this.turnMessages });
  }
}

/** Each HTTP run gets a fresh SDK client; the egress guard sends only this turn. */
export async function runAGUITurn(turn: AGUITurn) {
  const controller = new AbortController();
  const abort = () => controller.abort(turn.signal.reason);
  if (turn.signal.aborted) abort();
  else turn.signal.addEventListener("abort", abort, { once: true });

  const llmux: Record<string, unknown> = {
    target: turn.model,
    previousResponseId: turn.previousResponseID,
    ui: turn.catalogSupport ?? chatCatalogSupport,
  };
  if (turn.action) llmux.action = turn.action;

  const messages = turn.message ? [turn.message] : [];
  const agent = new CurrentTurnAgent({
    url: turn.endpoint,
    threadId: turn.threadID,
    initialMessages: messages,
    headers: { "Idempotency-Key": turn.requestID, ...(turn.task ? { "X-Noeti-Task": turn.task } : {}) },
    fetch: turn.fetch ?? (async (url, init) => {
      const response = await fetch(url, { ...init, credentials: "same-origin" });
      if (!response.ok) throw await ChatError.from(response);
      return response;
    }),
  }, messages);

  try {
    return await agent.runAgent({
      runId: turn.requestID,
      abortController: controller,
      forwardedProps: { llmux },
    }, {
      onEvent: ({ event }) => turn.onEvent(event),
    });
  } finally {
    turn.signal.removeEventListener("abort", abort);
  }
}
