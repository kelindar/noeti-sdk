import { strict as assert } from "node:assert";
import { createServer } from "vite";
import { chromium } from "playwright";

let finishReply;
const chat = "urn:tenant:system:chat:example";
let accepted = false;
async function streamReply(req, res, next) {
  if (req.method !== "POST") return next();
  let body = "";
  for await (const chunk of req) body += chunk;
  const input = JSON.parse(body);
  assert.equal(input.runId, req.headers["idempotency-key"]);
  assert.equal(input.messages.length, 1);
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  const send = (event) => res.write("data: " + JSON.stringify(event) + "\n\n");
  send({ type: "RUN_STARTED", threadId: chat, runId: input.runId });
  send({ type: "TEXT_MESSAGE_START", messageId: "assistant", role: "assistant" });
  send({ type: "TEXT_MESSAGE_CONTENT", messageId: "assistant", delta: "Wel" });
  finishReply = () => {
    send({ type: "TEXT_MESSAGE_CONTENT", messageId: "assistant", delta: "come" });
    send({ type: "TEXT_MESSAGE_END", messageId: "assistant" });
    send({ type: "RUN_FINISHED", threadId: chat, runId: input.runId, result: { responseId: "resp_one" } });
    accepted = true;
    res.end();
  };
}
const server = await createServer({
  server: { host: "127.0.0.1", port: 0 }, mode: "solid",
  plugins: [{ name: "chat-test", configureServer(vite) { vite.middlewares.use("/api/chat", streamReply); } }],
});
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
    assert.equal(await page.getByRole("button", { name: /Small unit/i }).first().getAttribute("aria-pressed"), "true");
    await page.getByRole("button", { name: /Large unit/i }).click();
    await page.getByRole("button", { name: "Review", exact: true }).click();
    const equipment = JSON.parse(await page.locator("output").textContent());
    assert.deepEqual(equipment.context.equipment, ["small", "large"]);
    const day = page.locator('time[datetime="2028-02-29"]');
    assert.equal(await day.innerText(), await page.evaluate(() => new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date("2028-02-29"))));
    await day.click();
    const date = JSON.parse(await page.locator("output").textContent());
    assert.deepEqual(date.context, { date: "2028-02-29" });
    await page.getByRole("button", { name: "10:00 AM" }).click();
    await page.getByRole("button", { name: "Confirm", exact: true }).click();
    assert.equal(await page.locator("#host").textContent(), "Confirmed");
    await page.goto(base + "/examples/browser/?mode=" + mode + "&carousel");
    await page.getByRole("button", { name: "Garden salad" }).click();
    assert.deepEqual(JSON.parse(await page.locator("output").textContent()).context, { id: "salad" });
    const button = (name) => page.getByRole("button", { name, exact:true });
    const shot = async (name) => {
      if (process.env.WIDGET_SCREENSHOTS) await page.screenshot({path: process.env.WIDGET_SCREENSHOTS + "/" + mode + "-" + name + ".png"});
    };
    await page.goto(base + "/examples/browser/?mode=" + mode + "&visit");
    await button("Increase AC units").click();
    await page.getByText(/AED 1,?400/).waitFor();
    await page.getByText("Duration 120 minutes").waitFor();
    await shot("visit");
    await button("Increase AC units").click();
    assert(await button("Increase AC units").isDisabled());
    await button("Add a gate pass").click();
    await button("Save pass").click();
    assert(await page.getByRole("dialog").isVisible());
    const [camera] = await Promise.all([page.waitForEvent("filechooser"),button("Take photo").click()]);
    assert.equal(await camera.element().getAttribute("capture"),"environment");
    await camera.setFiles([]);
    const [upload] = await Promise.all([page.waitForEvent("filechooser"),button("Upload file").click()]);
    assert.equal(await upload.element().getAttribute("capture"), null);
    await upload.setFiles({name:"pass.pdf",mimeType:"application/pdf",buffer:Buffer.from("%PDF-1.4")});
    await page.getByLabel("Pass details").fill("Gate 3");
    await shot("sheet");
    await button("Save pass").click();
    await page.getByText("Gate pass saved").waitFor();
    assert.deepEqual(JSON.parse(await page.locator("#host").getAttribute("data-action")), {name:"savePass",context:{note:"Gate 3"},file:"pass.pdf"});
    await page.evaluate(async () => {
      const fixtures = await fetch("/catalog/conformance.json").then(r=>r.json());
      const payload = fixtures.find(f=>f.name==="visit controls").surface.payload;
      for (const [revision,text] of [[3,"Approved"],[2,"Stale"]]) {
        payload[1].updateComponents.components = [{id:"root",component:"Text",text}];
        window.dispatchEvent(new CustomEvent("visit-status",{detail:{revision,payload}}));
      }
    });
    await page.getByText("Approved").waitFor();
    await page.goto(base + "/examples/browser/?mode=" + mode + "&visit");
    await button("Decrease AC units").click();
    await button("Choose a time").click();
    assert.deepEqual(JSON.parse(await page.locator("body > output").textContent()).context, {qty:2});
    await page.goto(base + "/examples/browser/?mode=" + mode + "&rating");
    await button("4 stars").click();
    await button("Dark").click();
    await shot("rating");
    await button("Review feedback").click();
    assert.deepEqual(JSON.parse(await page.locator("#host").getAttribute("data-action")).context, {rating:"4",mode:"dark"});
    assert.deepEqual(errors, []);
    await page.close();
  }
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  page.on("pageerror", (error) => console.error(error));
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
    await route.continue();
  });
  await page.goto(base + "/examples/browser/");
  await page.setViewportSize({ width: 360, height: 680 });
  const attach = page.getByRole("button", { name: "Attach images" });
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), attach.click()]);
  assert(chooser.isMultiple());
  await chooser.setFiles([]);
  assert(await page.getByRole("button", { name: "Send" }).isDisabled());
  assert(await page.locator(".noeti-chat").evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.getByRole("textbox", { name: "Message" }).fill("Hello").catch(async (error) => { throw new Error(await page.locator("body").innerText(), { cause: error }); });
  await page.getByRole("textbox", { name: "Message" }).press("Enter");
  await page.getByText("Wel", { exact: true }).waitFor();
  assert(await page.getByRole("button", { name: "Stop" }).isVisible());
  finishReply();
  await page.getByText("Welcome", { exact: true }).waitFor({ timeout: 6000 });
  await page.getByRole("button", { name: "Send" }).waitFor();
  assert.equal(await page.locator("noeti-chat style").count(), 1);
  await page.reload();
  await page.getByText("Welcome", { exact: true }).waitFor({ timeout: 6000 });
  await page.evaluate(async () => {
    const { uiItem } = await import("/src/index.ts");
    const fixtures = await (await fetch("/catalog/conformance.json")).json();
    const sample = fixtures.find(item => item.name === "rental summary typography");
    const surface = document.createElement("noeti-surface");
    surface.item = uiItem({ ...sample.surface, id: "msg_one_0" });
    document.body.append(surface);
  });
  const summary = page.locator("noeti-surface");
  const type = await summary.locator("[data-variant]").evaluateAll(nodes => nodes.map(node => {
    const css = getComputedStyle(node);
    return [css.fontSize, css.lineHeight, css.fontWeight];
  }));
  assert.deepEqual(type.slice(0, 4), [["18px","24px","600"], ["14px","20px","400"], ["13px","20px","400"], ["14px","20px","500"]]);
  assert.equal(await summary.locator('[data-variant="value"]').first().evaluate(el =>
    el.getBoundingClientRect().top - el.closest(".noeti-node").previousElementSibling.getBoundingClientRect().bottom), 4);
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
