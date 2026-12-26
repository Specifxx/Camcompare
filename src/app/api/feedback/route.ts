// POST /api/feedback: one message from the feedback form into the private
// feedback table (lib/feedback.ts). JSON in, JSON out. Without DATABASE_URL
// it answers 503 and the form says feedback isn't connected yet. Once saved, it
// is emailed to CONTACT_EMAIL (camcompareapp@gmail.com), Reply-To the visitor,
// at most NOTICE_CAPS.feedback a day; the row is already safe if that fails.
// Logs never carry what the visitor wrote, their email or the connection string.
import { notifyOwnerBounded } from "@/lib/community/notify";
import { KIND_LABEL } from "@/lib/feedback-kinds";
import { checkSubmission, clientIp, feedbackConfigured, feedbackLimiter, logSafe, NOT_CONNECTED, saveFeedback } from "@/lib/feedback";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Far above a 4,000-character message in JSON; anything bigger isn't from the form. */
const MAX_BODY = 20_000;

const reply = (status: number, body: { ok: boolean; error?: string }, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

export async function POST(req: Request) {
  if (!feedbackConfigured()) return reply(503, { ok: false, error: NOT_CONNECTED });
  // JSON only: another site's plain HTML form can't send this content type
  // without a CORS preflight, which this route never answers.
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return reply(415, { ok: false, error: "Send the form as JSON." });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return reply(413, { ok: false, error: "That message is too long." });

  const limit = feedbackLimiter.hit(clientIp(req.headers));
  if (!limit.ok) return reply(429, { ok: false, error: "You've sent a lot of feedback in a short time. Please try again in a few minutes." }, { "Retry-After": String(limit.retryAfterS) });

  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY) return reply(413, { ok: false, error: "That message is too long." });
    body = JSON.parse(text);
  } catch {
    return reply(400, { ok: false, error: "Something in the form isn't right. Please try again." });
  }

  const verdict = checkSubmission(body, req.headers.get("user-agent"));
  if (verdict.action === "reject") return reply(verdict.status, { ok: false, error: verdict.error });
  if (verdict.action === "drop") return reply(200, { ok: true });

  const r = verdict.row;
  let saved = true;
  try {
    await saveFeedback(r);
  } catch (e) {
    saved = false;
    console.error(`feedback: save failed (${r.kind}, ${r.message.length} chars): ${logSafe(e)}`);
  }
  const emailed = await notifyOwnerBounded(
    "feedback",
    `Feedback (${KIND_LABEL[r.kind]}): ${r.message.replace(/\s+/g, " ").slice(0, 80)}`,
    [
      `${KIND_LABEL[r.kind]}${r.market ? ` · ${r.market.toUpperCase()}` : ""}${r.page ? ` · ${r.page}` : ""}`,
      `From: ${r.email ?? "no email given"}`,
      "",
      r.message,
      ...(saved ? [] : ["", "This email is the only copy: the database refused the message, so it is not on the admin page."]),
    ],
    r.email,
  );
  // The visitor hears "sent" only when the message is kept somewhere: the table or the owner's inbox.
  if (!saved && !emailed) return reply(500, { ok: false, error: "We couldn't save that just now. Please try again in a minute." });
  return reply(201, { ok: true });
}
