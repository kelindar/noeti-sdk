import { strict as assert } from "node:assert";
import { createServer } from "vite";
import { chromium } from "playwright";

const server = await createServer({ server: { host: "127.0.0.1", port: 0 }, mode: "solid" });
await server.listen();
const address = server.httpServer?.address();
assert(address && typeof address !== "string");
const base = "http://127.0.0.1:" + address.port;
const browser = await chromium.launch();
try {
  for (const mode of ["solid", "web"]) {
    const page = await browser.newPage({ viewport: mode === "solid" ? { width: 1280, height: 900 } : { width: 375, height: 812 } });
    const errors = [];
    page.on("pageerror", (error) => { errors.push(error.message); });
    page.setDefaultTimeout(4000);
    await page.goto(base + "/examples/browser/?mode=" + mode);
    await page.getByRole("button", { name: /Small unit/i }).first().waitFor({ timeout: 6000 }).catch(async () => {
      throw new Error("No Widget rendered: " + await page.locator("body").innerText() + " " + errors.join(", "));
    });
    assert(await page.getByRole("button", { name: /Unavailable unit/i }).isDisabled());
    await page.getByRole("button", { name: /Small unit/i }).press("Space");
    await page.getByRole("button", { name: /Large unit/i }).click();
    await page.getByRole("button", { name: "Review", exact: true }).click();
    const equipment = JSON.parse(await page.locator("output").textContent());
    assert.deepEqual(equipment.context.equipment, ["small", "large"]);
    await page.getByRole("button", { name: "2028-02-29" }).click();
    const date = JSON.parse(await page.locator("output").textContent());
    assert.deepEqual(date.context, { date: "2028-02-29" });
    await page.getByRole("button", { name: "10:00 AM" }).click();
    await page.getByRole("button", { name: "Confirm", exact: true }).click();
    assert.equal(await page.locator("#host").textContent(), "Confirmed");
    await page.goto(base + "/examples/browser/?mode=" + mode + "&carousel");
    await page.getByRole("button", { name: "Reply buttons" }).click();
    assert.deepEqual(JSON.parse(await page.locator("output").textContent()).context, { id: "second" });
    assert.deepEqual(errors, []);
    await page.close();
  }
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  page.on("pageerror", (error) => console.error(error));
  const chat = "urn:tenant:system:chat:example";
  let accepted = false;
  await page.route("**/api/chat", async (route) => {
    const request = route.request();
    if (request.method() === "GET") {
      return route.fulfill({ json: accepted ? {
        chat, continuation: "resp_one", items: [{
          id: "one",
          input: [{ id: "user", content: [{ type: "input_text", text: "Hello" }] }],
          output: [{ id: "assistant", content: [{ type: "output_text", text: "**Welcome**" }] }],
        }],
      } : { items: [] } });
    }
    const input = request.postDataJSON();
    assert.equal(input.runId, request.headers()["idempotency-key"]);
    assert.equal(input.messages.length, 1);
    const body = [
      { type: "RUN_STARTED", threadId: chat, runId: input.runId },
      { type: "TEXT_MESSAGE_START", messageId: "assistant", role: "assistant" },
      { type: "TEXT_MESSAGE_CONTENT", messageId: "assistant", delta: "**Welcome**" },
      { type: "TEXT_MESSAGE_END", messageId: "assistant" },
      { type: "RUN_FINISHED", threadId: chat, runId: input.runId, result: { responseId: "resp_one" } },
    ].map((event) => "data: " + JSON.stringify(event) + "\n\n").join("");
    accepted = true;
    await route.fulfill({ contentType: "text/event-stream", body });
  });
  await page.goto(base + "/examples/browser/");
  await page.getByRole("textbox", { name: "Message" }).fill("Hello").catch(async (error) => { throw new Error(await page.locator("body").innerText(), { cause: error }); });
  await page.getByRole("textbox", { name: "Message" }).press("Enter");
  await page.getByText("Welcome", { exact: true }).waitFor({ timeout: 6000 });
  await page.reload();
  await page.getByText("Welcome", { exact: true }).waitFor({ timeout: 6000 });
  await page.evaluate(() => {
    const input = document.createElement("noeti-input");
    document.body.append(input);
    input.placeholder = "Custom prompt";
    input.value = "Edited";
    const text = document.createElement("noeti-text");
    text.text = '<img src=x onerror="window.fail=true"> [unsafe](javascript:alert(1))';
    document.body.append(text);
  });
  assert.equal(await page.getByRole("textbox", { name: "Custom prompt" }).inputValue(), "Edited");
  assert.equal(await page.locator("noeti-text img, noeti-text a").count(), 0);
  console.log("Native Solid, Web Component, endpoint-only chat, reopen, reactive properties and safe Markdown passed.");
} finally {
  await browser.close();
  await server.close();
}
