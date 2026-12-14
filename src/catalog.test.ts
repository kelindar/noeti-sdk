import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import fixtures from "../catalog/conformance.json";
import catalog from "../catalog/v4.json";
import manifest from "../catalog/manifest.json";
import { actionValues, uiItem, type Component } from "./catalog.js";

type NamedComponent = Component["component"];
type SchemaComponent = keyof typeof catalog.components;
const componentTypesMatch: Exclude<NamedComponent, SchemaComponent> | Exclude<SchemaComponent, NamedComponent> extends never ? true : false = true;

describe("Noeti catalog conformance", () => {
  test("export matches the Noeti manifest", () => {
    for (const [name, digest] of Object.entries(manifest.sha256)) {
      const content = readFileSync(new URL("../catalog/" + name, import.meta.url), "utf8").replace(/\r\n/g, "\n");
      expect(createHash("sha256").update(content).digest("hex")).toBe(digest);
    }
  });

  test("component names match the exported schema", () => expect(componentTypesMatch).toBe(true));
  for (const fixture of fixtures) {
    test(fixture.name, () => {
      const parsed = uiItem({ ...fixture.surface, id: "msg_test_0" });
      expect(Boolean(parsed)).toBe(fixture.valid);
      if (!parsed) return;
      for (const example of fixture.actions ?? []) {
        const action = example.action;
        const control = parsed.surface.components.get(action.sourceComponentId);
        if (!control || !("action" in control)) throw new Error("Missing fixture action control");
        const fields: Record<string, unknown> = {};
        for (const [key, source] of Object.entries(control.action?.event.context ?? {})) {
          if (typeof source === "object" && Object.hasOwn(action.context, key)) {
            fields[source.path] = (action.context as Record<string, unknown>)[key];
          }
        }
        const resolved = actionValues(parsed.surface, action.sourceComponentId, fields);
        if (example.valid) expect(resolved).toEqual({ name: action.name, context: action.context });
        else expect(resolved).not.toEqual({ name: action.name, context: action.context });
      }
    });
  }
});
