import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { routeManifest } from "../../scripts/httpRouteManifest.mjs";

test("route extraction preserves paths and route middleware order", () => {
  const document = readFileSync(new URL("../../docs/TECHNICAL_DEBT_ROUTES.md", import.meta.url), "utf8");
  const expected = document.match(/```text\n([\s\S]+?)\n```/)?.[1];
  assert.ok(expected);
  assert.equal(routeManifest(), expected);
});
