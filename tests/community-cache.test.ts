// The community's database is a small free one that must be allowed to sleep
// (DECISIONS.md, 2026-12-31): public reads come from the cached answers, and
// every write the public can see expires them.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { changesPublicReads } from "../src/lib/community/db";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const walk = (d: string): string[] => fs.readdirSync(path.join(process.cwd(), d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));

test("every public community read is served from the cached answers", () => {
  const publicRoutes = walk("src/app/api/community").filter((f) => f.endsWith("route.ts") && read(f).includes("publicJson("));
  assert.ok(publicRoutes.length >= 9, `found ${publicRoutes.length}`);
  for (const f of publicRoutes) {
    const src = read(f);
    const get = src.slice(src.indexOf("export async function GET"));
    const body = get.slice(0, get.indexOf("\n}\n"));
    assert.match(body, /await cached[A-Z]/, `${f}: GET doesn't use lib/community/cached.ts`);
    assert.doesNotMatch(body, /await (list|get|profile|dealScores|targetExists|q)\w*\(/, `${f}: GET reads the database directly`);
  }
});

test("a write the public can see expires the cached answers", () => {
  for (const t of ["comments", "reviews", "threads", "posts", "requests", "votes"])
    for (const s of [`INSERT INTO community_${t} (user_id) VALUES ($1)`, `UPDATE community_${t} SET hidden = $2`, `DELETE FROM community_${t} WHERE id = $1`]) assert.ok(changesPublicReads(s), s);
  assert.ok(changesPublicReads("UPDATE community_users SET banned = $2 WHERE id = $1::bigint"));
  assert.ok(changesPublicReads("UPDATE community_users SET username = $2, username_lower = $3"));
});

test("a read, a sign-in or a private write leaves them alone", () => {
  for (const s of [
    "SELECT 1 FROM community_comments",
    "INSERT INTO community_users (email, last_seen_at) VALUES ($1, now()) ON CONFLICT (email) DO UPDATE SET last_seen_at = now()",
    "INSERT INTO community_sessions (token_hash) VALUES ($1)",
    "INSERT INTO community_login_tokens (token_hash) VALUES ($1)",
    "INSERT INTO community_reports (user_id) VALUES ($1)",
    "INSERT INTO community_notices (day, kind, n) VALUES (current_date, $1, 1)",
    "INSERT INTO community_collection (user_id) VALUES ($1)",
  ])
    assert.equal(changesPublicReads(s), false, s);
});

test("every statement in the community code that writes posts or votes is one the check knows", () => {
  const src = read("src/lib/community/db.ts") + read("src/lib/community/stories-db.ts");
  const writes = [...src.matchAll(/["'`]((?:INSERT INTO|UPDATE|DELETE FROM) (?:community_\w+|\$\{TABLE\[kind\]\})[^"'`]*)/g)].map((m) => m[1]);
  assert.ok(writes.length > 20, `found ${writes.length}`);
  const other = /community_(sessions|login_tokens|reports|notices|collection)\b/;
  for (const w of writes) {
    const text = w.replace("${TABLE[kind]}", "community_comments");
    if (other.test(text.split(" ").slice(0, 3).join(" ")) || text.startsWith("INSERT INTO community_users")) continue;
    assert.ok(changesPublicReads(text), w);
  }
});
