import { test } from "node:test";
import assert from "node:assert/strict";
import { postSlugs } from "../src/lib/guide-blocks";
import { guides } from "../src/lib/guides";
import { hasLicensedThumb } from "../src/lib/images";

// Owner, 2026-12-18: "make sure all the guides we output have an image thumbnail of an actual product".
// A guide's card (GuideThumb) and link preview (guides/[slug]/opengraph-image) draw the licensed photos
// of the products it names: its `hero`, then its picks, spec rows and top lists. A guide with none would
// fall back to a text-only card, so it fails here: give it a `hero:` whose product has a licensed photo.
test("every guide and blog post has a real product photo for its thumbnail and link preview", () => {
  const missing = guides()
    .filter((g) => !postSlugs(g).some(hasLicensedThumb))
    .map((g) => g.slug);
  assert.deepEqual(missing, [], `guides with no licensed product photo: ${missing.join(", ")}`);
});

test("a guide's hero, when set, is a product with a licensed photo", () => {
  const bad = guides()
    .filter((g) => g.hero && !hasLicensedThumb(g.hero))
    .map((g) => `${g.slug} -> ${g.hero}`);
  assert.deepEqual(bad, [], bad.join("; "));
});
