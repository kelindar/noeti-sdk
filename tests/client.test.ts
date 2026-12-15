import { expect, test } from "bun:test";
import { createChat, runAGUITurn, ChatError, type ParticipantTransport, type Page, type BaseEvent } from "../src/index.js";

const talk = "urn:acme:default:chat:c1";
const canonical = "resp_first";
const page = (extra: Partial<Page> = {}): Page => ({
  chat: talk, continuation: canonical,
  items: [{ id: "first", output: [{ id: "msg_first_0", content: [{ type: "output_text", text: "Welcome" }] }] }],
  ...extra,
});

test("the AG-UI adapter sends only the current input and preserves provenance", async () => {
  const action = { name: "confirm", sourceItemId: "msg_first_0", sourceResponseId: canonical, sourceComponentId: "confirm", surfaceId: "choices", context: { equipment: ["one"] } };
  const events: string[] = [];
  await runAGUITurn({
    endpoint: "/api/chat", threadID: talk, requestID: "try-1", previousResponseID: canonical,
    action, signal: new AbortController().signal, onEvent: (event) => { events.push(event.type); },
    fetch: async (_url, init) => {
      expect(new Headers(init?.headers).get("Idempotency-Key")).toBe("try-1");
      const input = JSON.parse(String(init?.body));
      expect(input.messages).toEqual([]);
      expect(input.forwardedProps.llmux.action).toEqual(action);
      expect(input.forwardedProps.llmux.previousResponseId).toBe(canonical);
      return new Response(
        ["RUN_STARTED", "RUN_FINISHED"].map((type) => "data: " + JSON.stringify({ type, threadId: talk, runId: "try-1" }) + "\n\n").join(""),
        { headers: { "Content-Type": "text/event-stream" } },
      );
    },
  });
  expect(events).toEqual(["RUN_STARTED", "RUN_FINISHED"]);
});

test("an uncertain send retries the identical logical request and replaces streamed output", async () => {
  let accepted = false;
  const attempts: unknown[] = [];
  const client = createChat({ transport: {
    read: async () => accepted ? page({ continuation: "resp_second", items: [...page().items, {
      id: "second", input: [{ id: "question", content: [{ type: "input_text", text: "Hello" }] }],
      output: [{ id: "answer", content: [{ type: "output_text", text: "Hi" }] }],
    }] }) : page(),
    run: async (turn) => {
      attempts.push({ id: turn.requestID, message: turn.message, parent: turn.previousResponseID });
      turn.onEvent({ type: "TEXT_MESSAGE_CONTENT", messageId: "answer", delta: "Hi" } as BaseEvent);
      if (attempts.length === 1) throw new Error("connection lost");
      accepted = true;
    },
  } });
  await client.open();
  await client.send("Hello");
  expect(client.snapshot.retryable).toBe(true);
  await client.retry();
  expect(attempts[1]).toEqual(attempts[0]);
  expect(client.snapshot.continuation).toBe("resp_second");
  expect(client.snapshot.messages.map((item) => item.text)).toEqual(["Welcome", "Hello", "Hi"]);
  client.dispose();
});

test("opening another chat discards a late response and never stops execution", async () => {
  let resolveLate!: (value: Page) => void;
  let stopped = false;
  const transport: ParticipantTransport = {
    read: async ({ chat }) => chat === talk ? new Promise((resolve) => { resolveLate = resolve; })
      : page({ chat: "next", items: [{ id: "first", output: [{ content: [{ type: "output_text", text: "Second chat" }] }] }] }),
    run: async () => {},
    stop: async () => { stopped = true; },
  };
  const client = createChat({ transport });
  const first = client.open(talk);
  await client.open("next");
  resolveLate(page());
  await first;
  expect(client.snapshot.chat).toBe("next");
  expect(client.snapshot.messages.map((item) => item.text)).toEqual(["Second chat"]);
  client.dispose();
  expect(stopped).toBe(false);
});

test("operator reads reconcile pending deliveries and deny customer turns", async () => {
  let delivery = "pending";
  let revoked = false;
  const replies: string[] = [];
  const client = createChat({ operator: {
    read: async () => {
      if (revoked) throw new ChatError(403, "Access ended");
      return page({ items: [{ id: "first", outputAuthor: "human", delivery, output: [{ content: [{ type: "output_text", text: "Help is here" }] }] }] });
    },
    reply: async ({ customerMessageId }) => { replies.push(customerMessageId); delivery = "sent"; },
    resume: async () => { revoked = true; },
  } });
  await client.open();
  expect(client.snapshot.messages[0]?.delivery).toBe("pending");
  await client.send("Forbidden");
  await client.reply(canonical, "Help is here");
  expect(replies).toEqual(["first"]);
  expect(client.snapshot.messages[0]?.delivery).toBe("sent");
  await client.resume();
  expect(client.snapshot.messages).toEqual([]);
  expect(client.snapshot.error).toBe("Access ended");
  client.dispose();
});
