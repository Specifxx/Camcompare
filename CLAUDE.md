# Working in this repo

**One production build per 12 hours, and production only (owner, 2026-11-02: Vercel spend capped at $5–6 a
day).** `scripts/vercel-ignore-build.sh` skips a `[deploy]` commit within 12 hours of the last production
deployment (it rides the next release); `[urgent]` in the subject shortens that to 8 hours (never less: 2026-11-19, a network ceiling of 57 builds a day), only when the owner says
so. `vercel.json` disables every branch except production (`"**": false`), so no preview is ever built.
Never dispatch a manual release just to ship a merge. DECISIONS.md, 2026-11-02.

CamCompare: camera and lens specs side by side, and new, used and refurbished
prices at retailers in five markets (US, UK, EU, Australia, Singapore). Free,
paid by affiliate links and (later) ads. A sister site of RiftCompare
(Specifxx/TCGEmpire), built on its Compare framework minus the parts that
cost RiftCompare money.

Background: `docs/FEASIBILITY.md` says why it is shaped this way;
`DECISIONS.md` gives the rules below.

## No database for public data, on purpose

Public data has no database; private data uses two small tables in one Neon
project (`DATABASE_URL`): `feedback` (`src/lib/feedback.ts`), written by
`/api/feedback` and read only by the owner's `/admin/<ADMIN_KEY>` page, and
`price_alerts` (`src/lib/alerts.ts`), email price alerts written by
`/api/alerts`, read by `scripts/check-alerts.ts` after each price import and
by the token-only `/alerts/manage` page; emails go through Resend
(`RESEND_API_KEY`). Nothing public ever reads either, and no page reads them
at build time.

**The one deliberate exception: the community** (`src/lib/community/`,
DECISIONS.md "Community v1"). Comments, votes, reviews and discussion threads
are public but user-generated, change by the minute and can't be commits, so
they live in the same Neon project: `community_users` (email, username, ban
flag; the email is never returned publicly), `community_login_tokens`
(SHA-256 of each magic link, 15 minutes, single use) and `community_sessions`
(hashed session tokens; cookies signed with `AUTH_SECRET`), private; and
`community_comments`, `community_votes`, `community_reviews`,
`community_threads`, `community_posts` (member stories, `/stories`) and
`community_requests` (the feature and gear request board, `/requests`, with
an owner status), public through the API; plus `community_reports`,
`community_notices` (daily owner-email counts) and `community_collection`
(each member's My gear list, `/collection`, one JSONB row read only by its
owner, never public, never on `/admin`), private. They are read **at
request time by client fetches only** (and by the owner's `/admin`), after the static page renders, through
`/api/community/*` GETs the CDN caches for 30 s (`s-maxage=30,
stale-while-revalidate=60`). **Behind the CDN they read only the cached answers in
`src/lib/community/cached.ts`, never the database** (2026-12-31: one query per page view kept
the free Neon project awake all day and it was cut off for ten days). A write the public can
see expires them (`changesPublicReads`, `db.ts`); `tests/community-cache.test.ts`. No page
reads them at build time or server-side, pages stay static, and thread and
member, thread and story pages are static shells (`/community/t`, `/u`,
`/stories/p`, via rewrites). A story is noindex (added by the page's script)
and shows no cover image until the owner features it on `/admin`
(DECISIONS.md "Member stories and My gear"). Don't add server reads, ISR or
prewarming for them. My gear's values are static too: `public/values/`,
written at build by `scripts/build-values.ts` from price history.

Everything else public is JSON in `data/`, committed:

- `data/cameras/<slug>.json`, `data/lenses/<slug>.json`: the catalog
  (`src/lib/catalog/schema.ts`; how to write one: `docs/catalog-authoring.md`)
- `data/brands.json`, `data/mounts.json`
- `data/offers/<market>.json`: today's offers per market, written by
  `npm run import:prices`
- `data/price-history/<market>/YYYY-MM-DD.json`: each day's lowest new and used
  price per product
- `data/price-history-archive/<market>/<slug>.json`: price history from
  before we recorded it, read from archived copies of our retailers' own
  pages (Internet Archive, Common Crawl) by `scripts/backfill-history.ts`
  through the live matching; always labelled as archived where shown
  (DECISIONS.md "Price history backfill from archived store pages"). The
  product chart reads both through `public/history/<market>/<slug>.json`,
  written at build by `scripts/build-history-data.ts`.
- `data/image-credits/<slug>.json`: thumbnail credits
  (`public/products/<slug>.webp`)
- `data/viral.json`: the owner's "Viral cameras right now" list (slug + one
  line why), shown at `/viral-cameras`; `/digicams` is every `compact` camera
  in the catalog (`src/lib/curated.ts`)
- `data/amazon-asins.json`: Amazon ASINs found per marketplace. Amazon's
  *prices* are never committed: its licence allows a price to be kept for 24
  hours, so each build fetches them into the git-ignored `data/offers-amazon/`
  (`scripts/fetch-amazon-prices.ts`), and they stay out of price history,
  deals, metadata and structured data (`lowest`, `isAmazonOffer`).
- `data/accessories/<market>.json`: camera accessories (cages, batteries,
  tripods, cards, film, lights…) from listings the Shopify and structured
  sources already read but `matchListing` refuses, classified by
  `classifyAccessory` (`src/lib/accessories.ts`); and
  `data/accessory-history/<market>/YYYY-MM-DD.json`, the day's lowest price
  per GB per card/drive format and capacity. Both written by the import.

Pages read these at build time and are static. **No page sets `revalidate`.**
Data changes only through commits, and each release (a gated `[deploy]` commit) is a build. Don't add a
database for public data, an ISR interval or a request-time fetch for public data without an
entry in DECISIONS.md: RiftCompare's Neon egress and ISR-write bills are the
reason.

Builds:

- `refresh-prices.yml` commits prices to `main` every three hours with `[deploy]`
  in the subject; the build gate turns that into at most one production build
  every 12 hours (owner, 2026-11-02), which keeps Amazon prices under their
  24-hour limit.
- `claude/*` and `ccr-*` branches don't deploy (`vercel.json`).

## Markets

The US is the site root; the others live under `/uk`, `/eu`, `/au` and `/sg`
(`src/lib/markets.ts`). Pages are thin route files over shared views in
`src/views/`, which take a `market`.

- **Prices stay in their own currency.** Never convert one currency into
  another for display. A feed priced in another currency is refused. Two
  exceptions: the "Price around the world" panel on product pages
  (`src/components/WorldPrices.tsx`) shows each market's price in its own
  currency with an approximate conversion beside it, labelled "≈ at today's
  exchange rate" (`src/lib/fx.ts`, `data/fx.json` from `scripts/fetch-fx.ts`),
  and the global price comparison at `/world`, `/world/<brand>` and
  `/world/<brand>/<line>` (`src/lib/world.ts`, `src/components/WorldTable.tsx`),
  which converts every market's lowest new price into one currency the
  visitor picks, each figure marked ≈ with the store's own price under it
  (DECISIONS.md "Global price comparison page").
  Nowhere else: not cards, rows, deals, metadata or structured data.
- **Market product pages are noindex until three stores list them.** A product
  page outside the US is noindex, out of the sitemap and out of hreflang until
  three stores (Amazon not counted) list it in that market (`productIndexable`,
  `src/lib/indexing.ts`, 2026-11-07). Keep that rule wherever a page is added.
- **Regional pages are hreflang alternates, each its own canonical**, never
  canonical to the US page (DECISIONS.md "Indexing: canonicals, hreflang and
  internal links"). Links to a page that is noindex (the `/compare?c=`
  builder, a market's page of a product it doesn't list, story and saved
  pages) carry `rel="nofollow"`; `tests/seo.test.ts` checks the sitemap.
- **Compare pairs are global.** `/compare/<a>-vs-<b>` pages exist once for
  every market; their price row follows the visitor's market client-side.

## Google reads a short list (owner, 2026-12-31: "less is more")

`lib/google-core.ts` decides which pages Google is asked to read, for the page's robots tag, hreflang (`lib/seo.ts`) and `/sitemap.xml` alike. The rest
say noindex to Google by name only and stay in `/all-pages.xml` (IndexNow). A new page type goes in `lib/all-pages.ts`; one that does not use `pageMeta`
spreads `googleRobots(path)`. The rule never reads stock or price. Off switch `GOOGLE_CORE_ONLY`. `tests/google-core.test.ts`.

## Catalog rules

- **Specs are facts from the maker's spec sheet. Use `null` rather than a
  guess.** A wrong number on a comparison page is worse than a dash.
- Products announced before `CATALOG_FLOOR_YEAR` (2012) need a `keepReason`.
- **Every published product has a photo.** A licensed thumbnail with a credit
  always wins. With none, a store's own listing photo of it (new, body-only,
  in stock, never second-hand) stands in, hotlinked and credited "Image:
  <store>" (`src/lib/store-photos.ts`; owner, 2026-10-22). A product with
  neither is unpublished, not shown with a placeholder (`docs/images.md`). A
  photo found by search is checked by eye before it ships (`npm run thumbs:sheet`,
  `npm run thumbs:reject`).
- `rivals` decides which `/compare/<a>-vs-<b>` pages exist. Only list products
  buyers really cross-shop. A pair is indexed only when both products name
  each other (`isIndexedPair`). Don't generate every pair: that is scaled
  content.
- After editing the catalog, run `npm run catalog:check`. It also runs first in
  `npm run build`.

## Prices and links

- **Sources** live in `src/lib/sources/`:
  - Amazon Creators API;
  - eBay Browse;
  - affiliate-network product feeds;
  - Shopify `products.json`, only for camera shops that run Shopify and whose
    robots.txt allows it;
  - schema.org structured data (JSON-LD / OpenGraph product price) on a
    shop's own product pages (`src/lib/sources/structured.ts`), found through
    its sitemaps, only where robots.txt allows, one request at a time with a
    delay and a per-run budget. A feed or API replaces it when one exists.

  **Never Amazon or eBay pages** (their APIs only: Amazon's terms forbid any
  other price), **never past bot protection** (a 403, 429, Cloudflare
  challenge or captcha stops that shop, it is not worked around). See
  `docs/retailers.md`.
- **Matching.** Every listing goes through `matchListing` and `plausiblePrice`.
  Rules there may only refuse a listing, never loosen a match. Add a test in
  `tests/matching.test.ts` for any title you fix.
- **Links.** Every outbound retailer link goes through `affiliateUrl` with a
  `subId` and `OutboundLink` (rel sponsored), and shows "Paid link" next to it
  when it earns.
- **Order.** Offers are always sorted by price. Commission never decides order.
  The one exception (owner, 2026-10-30): eBay and Amazon (eBay first) are pinned above the
  sorted rows on product pages and in the quick view (`PinnedMarkets`), drawn
  exactly like a store row (owner, 2026-11-01) and labelled "Ad". They are outside the sort, never
  "Best price", and the store rows below keep their price order.
  Owner, 2026-12-05: paid rows blend in as ordinary price rows at the top; only the Best price tag and a small Ad tag remain;
  no larger pinned rows (buttons: "Two rows first, one button" below). The in-content ad block and the phone dock are labelled "Ad", not "Sponsored".
- **New feed retailers.** After adding one, run
  `npx tsx scripts/sync-workflow-feeds.ts` so the daily workflow gets its
  `FEED_URL_*` secret.

**The quick view's order (owner, 2026-12-28: the listings "should be at the very, very top"):** photo, name and cheapest price on the
left; on the right eBay's stored listings (`EbayListingTiles`), the small price history (`QuickHistory`), then the price rows, then
alerts, share and specs. `tests/quickview-order.test.ts`.
**Camera and lens pages the same (owner, 2026-12-30, `ItemTop.tsx`):** left photo, name, the alert; right eBay's listings, price history, the price rows. No
best-price box (`PriceBox` is gone). `tests/item-page-order.test.ts`.

## Ads

- **Louder ads since 2026-12-28 (owner: "For our non-TCG websites, I think we need to go hard on the ads"):** `TopShelf` (one eBay row under the header, every
  page, phone and computer) and `SuggestPanel` ("Suggested for you", a tab at the side that opens itself on pages 2, 5, 9 and 14, and on a computer's first
  page after a screen of scrolling), wired in `src/components/MoreAds.tsx`, rules in `src/lib/suggest-panel.ts` (the same file on the six non-card sites:
  change all six). The panel never opens itself on a phone's first page (Google marks that down), has no timer, backdrop or lock, gives way to buy buttons
  and typing, is eBay only and never for Premium members. This wins over any older "no pop-ups" or "no strip at the top" line here. `tests/more-ads.test.ts`.

`AdSlot` renders nothing until `NEXT_PUBLIC_ADSENSE_CLIENT` and a slot id are
set. Never place a slot beside a buy button or above a product's price, and
never add interstitials. Until a slot is set, `AdOrPromo` fills the same
positions with an `EbayPromo` box ("Paid link · eBay Partner Network"), under
the same placement rules. The EPN campaign (5339155912) is hard-coded in
`src/lib/affiliate.ts`; every eBay link goes through `src/lib/ebay-links.ts`
and is covered by the eBay section of `/disclosure`.

## Guide and blog thumbnails: a real product photo, always (owner, 2026-12-18)

"Make sure all the guides we output have an image thumbnail of an actual product or card or item ... a requirement for any guide
or blog we write in the future." A guide's card (`GuideThumb`) and link preview (`guides/[slug]/opengraph-image.tsx`) draw the
licensed photos of the products it names (`postSlugs`: its `hero:` first). Give every new guide a `hero:` whose product has a
licensed photo (`public/products/<slug>.webp` with a credit; fetch one with the manual `thumbs-fetch.yml` workflow, comma-separated
slugs, which pushes to a `ccr-thumbs-*` branch for review by eye). Never a drawn text-only cover, a generic illustration or AI art.
`tests/guide-photos.test.ts` fails a guide without one.

## URL freeze, and no surprise navigation (owner, 2026-11-17; Grok growth report, items 5 and 9)

- **Public URLs are frozen.** No mass path change (renaming a path pattern, moving a folder of pages, a new slug scheme) ships
  without a redirect map that 301s every old URL to its new one, and a test that pins it. An old URL never 404s.
- **Hosts never change.** An agent never flips a site's host or domain. The one change in force is DexCompare's move to
  dexcompare.io (owner); every other host stays as it is.
- **No pop-unders, no `window.open` on load, no cross-host redirects, no interstitials, no ad-network pop scripts.** The only
  automatic navigation is a same-host market choice, and a click never opens anything but what it names.
- **Two sides, one footer link.** The trading-card and wargame sites (tcgprices, Rift, OP, MTG, Dex, Gundam, Lorcana, YGO, Cyberpunk,
  Bandai, Wargame) are one side of the network; Scent, KaeYoung, Motor, Cam, Figure, Sports cards and Compare Empire are the other.
  A site never lists, tiles, searches or links a site on the other side (`sameSide` in `lib/family-network.ts`, the same file in every
  repo). A page carries at most ONE link to another site of ours, in the footer, to `/our-sites` (brand names, one URL each).
  A contextual link from a guide to another game is allowed when it is natural; a block repeated on every page is not.

## Price history is a Premium feature (owner, 2026-12-30)

Everyone sees 1D and 7D, 7D first; 30D, 3M and All are locked and a press opens a quiet Premium line in place, never by itself
(`lib/history-access.ts`, `components/HistoryRanges.tsx`). Never send more than the free week in a page or the quick view's data. A paid
range draws the shops' own prices only, never eBay's or Amazon's. `tests/history-access.test.ts`.

## No best-price spotlight (owner, 2026-12-30)

"We should not have like an area ... spotlighting the best price, like buy from, like cheapest at this site ... It should be like a non-biased price row where
you have all the price rows, and we still just have eBay and TCG Play at the very top." No box, sticky bar, button, tile, sentence, title or link picture
names ONE store as the cheapest or the place to buy. Say "From $X · N stores" and link to the rows. Only the rows name stores, with their small tag; a list
of deals on several products may name each row's store. `tests/no-price-spotlight.test.ts`.

## Two rows first, one button (owner, 2027-01-02)

"CAN WE MAKE THE BUTTON THE SAME - View Deal ... ALL OTHER VIEW DEALS SHOULD BE GREY - BUT THE EBAY AND TCG PLAYER AND AMAZON ONES ARE GREEN"; "EVEN IF THERE ISNT A
PRICE - THE TOP THREE ROWS SHOULD BE 1. TCGPLAYER, 2. EBAY, 3. AMAZON - AND IF THERE IS NO PRICE JUST MAKE THE BUTTON SAY "CHECK ON XXX"". No TCGplayer on this
site, so every price table and quick view opens with eBay, then Amazon, always (where that programme pays us in the region). A price: "View deal". None: a tagged link
with "Check on eBay / Amazon" and never an invented number. Those two buttons are green, every other store's is grey (`lib/buy-button.ts`). Amazon only ever shows its API's price.
Replaces every older line on button words and colours and on hiding an unpriced row. `tests/three-rows.test.ts`.

## Visitor counting waits for a person (owner, 2027-01-02)

Vercel bills every page view and event, and a bot flood cost US$25 in a day. `components/HumanAnalytics.tsx` (the same file on every site) sends nothing until the
visitor's first tap, key, scroll or mouse move. Never mount `<Analytics>` itself. `tests/human-analytics.test.ts`.
**Buy clicks only (owner, 2027-01-02: "only the buy-click events"):** `KEEP_EVENTS` in `lib/human-visit.ts` is all Vercel receives, no page views; any other
`track()` is dropped in the browser, and there is no server-side `track()`. Adding one to the list costs money: the owner's call.

## Checks

```
npm run catalog:check
npm run typecheck
npm run lint
npm test
npm run build
```

Record non-obvious decisions in `DECISIONS.md` (newest at the bottom).
