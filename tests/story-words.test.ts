import assert from "node:assert/strict";
import test from "node:test";
import { daysOf, storyFinds, storyQuery } from "../src/lib/story-words";

test("the story types the start of a name that finds more than one product", () => {
  const names = ["Warhammer 40,000: Armageddon", "Warhammer 40,000 Starter Set", "Creed Aventus (50ml)", "Creed Aventus Cologne"];
  assert.equal(storyQuery(names[0], names), "warhammer 40,000");
  assert.equal(storyQuery(names[2], names), "creed aventus");
  assert.equal(storyQuery("Hot Toys Grogu Deluxe Scale Model", names), "hot toys grogu deluxe");
  assert.deepEqual(storyFinds("warhammer 40,000", names.map((name) => ({ name }))).map((x) => x.name), names.slice(0, 2));
});

test("a price recorded only when it changes is held until the next one", () => {
  assert.deepEqual(daysOf([[8, 500], [10, 450]], 11, 5), [null, 500, 500, 450, 450]);
});
