// Every public community read goes through here, never straight to db.ts
// (DECISIONS.md, 2026-12-31). The free Neon project allows about 400 awake
// hours a month and stays up five minutes after each query, so one small
// query per page view kept it awake all day and it was cut off on
// 22 December. Answers are kept in Next's data cache under one tag, which
// db.ts expires on every write that changes what the public sees. The index
// says which products, posts, members and deals have anything at all, so a
// page with no comments, reviews, stories or votes never wakes the database.
//
// Public answers only: nothing per member and nothing private goes in here.
import { unstable_cache } from "next/cache";
import { COMMUNITY_TAG, getThread, listComments, listReviews, listThreads, profile, publicIndex } from "./db";
import { getStory, listRequests, listStories } from "./stories-db";
import { targetKey, type Sort, type Target } from "./rules";
import { targetExists } from "./targets";

/** The longest an answer is kept when nobody writes. An old answer is still served while the new one loads, or if it can't. */
const DAY = 86_400;

const cached = <A extends unknown[], R>(name: string, fn: (...args: A) => Promise<R>) =>
  unstable_cache((...args: A) => fn(...args), ["community-v1", name], { tags: [COMMUNITY_TAG], revalidate: DAY });

const index = cached("index", publicIndex);
const comments = cached("comments", listComments);
const reviews = cached("reviews", listReviews);
const stories = cached("stories", listStories);
const story = cached("story", getStory);
const thread = cached("thread", getThread);
const member = cached("member", profile);

export const cachedThreads = cached("threads", listThreads);
export const cachedRequests = cached("requests", listRequests);

export async function cachedComments(t: Target, sort: Sort, page: number): ReturnType<typeof listComments> {
  const none = { items: [], hasMore: false, total: 0 };
  // Products and releases are checked in this build's files; posts are in the index.
  if ((t.kind === "product" || t.kind === "release") && !(await targetExists(t))) return none;
  const ix = await index();
  if (t.kind === "thread" && !ix.threads.includes(t.id)) return none;
  if (t.kind === "post" && !ix.stories.includes(t.id)) return none;
  if (t.kind === "request" && !ix.requests.includes(t.id)) return none;
  const key = targetKey(t);
  return ix.commented.includes(key) ? comments(key, sort, page) : none;
}

export async function cachedReviews(...args: Parameters<typeof listReviews>): ReturnType<typeof listReviews> {
  if ((await index()).reviewed.includes(args[0])) return reviews(...args);
  return { items: [], hasMore: false, summary: { count: 0, average: null, histogram: [0, 0, 0, 0, 0] } };
}

export async function cachedStories(opts: Parameters<typeof listStories>[0]): ReturnType<typeof listStories> {
  if (opts.product && !(await index()).storied.includes(opts.product)) return { items: [], hasMore: false };
  return stories(opts);
}

export const cachedStory = async (id: string): ReturnType<typeof getStory> => ((await index()).stories.includes(id) ? story(id) : null);
export const cachedThread = async (id: string): ReturnType<typeof getThread> => ((await index()).threads.includes(id) ? thread(id) : null);
export const cachedProfile = async (lower: string): ReturnType<typeof profile> => ((await index()).members.includes(lower) ? member(lower) : null);

/** Scores for many deal keys, all from the index: keys nobody voted on are 0. */
export async function cachedDealScores(keys: string[]): Promise<Record<string, number>> {
  const scores = new Map((await index()).deals);
  return Object.fromEntries(keys.map((k) => [k, scores.get(k) ?? 0]));
}
