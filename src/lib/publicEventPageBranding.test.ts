import assert from "node:assert/strict";
import test from "node:test";

import { DEFAULT_PUBLIC_THEME_COLOR, resolvePublicBrandLabel, resolvePublicThemeColor } from "./publicEventPageBranding";

test("old default public branding resolves to Jad108 and custom event labels remain intact", () => {
  assert.equal(resolvePublicBrandLabel(" Meetrix "), "Jad108");
  assert.equal(resolvePublicBrandLabel(undefined), "Jad108");
  assert.equal(resolvePublicBrandLabel("Sahaja Yoga Thailand"), "Sahaja Yoga Thailand");
});

test("public theme colors accept only six-digit hex values", () => {
  assert.equal(resolvePublicThemeColor("#12AbEf"), "#12abef");
  assert.equal(resolvePublicThemeColor("red;}</style><script>alert(1)</script>"), DEFAULT_PUBLIC_THEME_COLOR);
  assert.equal(resolvePublicThemeColor("javascript:alert(1)"), DEFAULT_PUBLIC_THEME_COLOR);
});
