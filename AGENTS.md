# Project context

Guild website for VEM VARE SOM CASTA, a Horde guild on the PvP ruleset of WoW: Forever, EU. Adam is the product owner and makes the decisions. He writes in Swedish, and the site is in Swedish (html lang="sv", dates and numbers sv-SE; the stats panel keeps the game's number format), except WoW terms, which stay in English as players use them: class and race names, PvP, roster, gear, stats, talents, professions, achievements, honorable kills, battlegrounds, item level, level, rank, slot and stat names, tooltip text.

## What it does

- Front page: guild name, "Senaste i guilden" feed, latest news, class composition. The feed (src/server/events.ts → public/data/events.json, last 30 days) shows level-ups (from level history, one per level reached), achievements ("Level N" ones skipped), members who joined or left (roster compared with last run's `members:seen`; events kept under `events:roster`), and what changed since the last data run (src/server/changes.ts): new gear of rare quality or better (with its tooltip; every item ever seen equipped is remembered, so swapping back isn't news), new recipes in a profession the member already had, Revered and Exalted, a dungeon's last boss killed for the first time, a higher PvP rank, honorable kill milestones (100, 250, 500, 1 000 …), new hunter pets, deaths from the statistics (drowned, fell, fatigue, fire, lava, died in a dungeon, lost a duel, and killed by Alliance outside battlegrounds: deaths from the opposite faction minus battleground deaths; DEATH_STATS in changes.ts), and Alliance killed outside battlegrounds (World Honorable Kills, statistic 381; when a member both killed and was killed by Alliance in the same run, one line says both). What each character had is saved as `feedstate:{slug}`; a character or a part of its data seen for the first time is only recorded. Those events are kept under `events:changes`, with last week's leaderboard winners (one line per member, added by the first run of a new week from `weekly:last`). Added at build (src/components/GuildFeed.tsx): new all-time fishing records and each finished week's biggest catch.
- /roster: every guild member, search, class filter, sorting (state in URL search params; highest level first by default), no rank column (decided 2026-12-04), "Updated X ago · updates every hour".
- /character/$slug: armory page on one page, no tabs. The left column has a compact paper doll (gear icons down both sides, weapons below, character render in the middle; "Visa i 3D" swaps the render for Wowhead's 3D model viewer, loaded only on click because a view downloads about 15 MB: the race model is about 30 MB, gzipped to 13 MB by Pages) and attributes; the right column has talent trees drawn like the in-game talent frame, then hunter pets (hunters only), professions, reputation, PvP, achievements and level history. Under Stats in the left column, "Senaste händelser": the character's own feed (the same events, first name only, plus every catch of theirs from content/catches). Item and talent tooltips in the game's style, placed next to the hovered icon (src/components/Tooltip.tsx, rendered in `<body>`).
- /leaderboards ("Topplistor"): top 5 per statistic from the game's statistics (/achievements/statistics, stored as `counters` on each character by statistic id), all-time or this ISO week (`?period=week`). The boards are listed in src/server/leaderboards.ts (BOARDS); a board can add several statistics together (`sum`, like "Mest social" from the /hug, /lol, /wave and /cheer counts). Blizzard has no history, so `statweek:{slug}` keeps each member's numbers from the start of the week; a member first seen mid-week counts from then.
- /firsts ("Först i guilden"): the first member to reach level 40, 50 and 60, to kill each boss, to become exalted with each faction, and to earn each achievement (src/server/firsts.ts → public/data/firsts.json). Saved under `firsts:records`; a first is only replaced by an earlier one, so it stays when its holder leaves. Levels come from level history (a member already past a milestone when first seen gets "senast <date>"), achievements from Blizzard's completed_timestamp (characters keep every completed achievement as `achievements.completed`), bosses from the statistics' Dungeons & Raids > Boss Kills (kept per character as `bossKills`; last_updated is the latest kill, so exact with one kill and "senast <date>" with more), exalted from the data run that first sees it (`firsts:exalted` remembers what each member already had when first seen, so only later exalted counts). Forever has no level achievements and the API has no mounts, so there's no epic mount first. Linked from Topplistor and the feed, not the main menu. The feed marks level, profession, boss and exalted firsts ("först i guilden"); other achievements aren't marked, since nearly all are firsts in a small guild.
- /crafting ("Vem kan crafta?"): recipe search (`?q=`) and profession filter (`?p=`) showing who in the guild knows each recipe, and an overview card per profession with members' skill. Built from /professions known_recipes (src/server/crafting.ts → public/data/crafting.json). Recipes are kept in the store per character but stripped from character pages. Each recipe has an icon and a tooltip (hover, focus or tap) with the crafted item's game-style tooltip and its reagents, or an enchant's description: src/server/recipes.ts fetches /data/wow/recipe/{id}, its media and the crafted item for recipes the guild knows, saved 30 days as `recipe:{id}` (about three calls a recipe, RECIPE_CALL_BUDGET 600 a run, the rest next run), and writes public/data/recipes/<profession>.json, which the page loads on first hover or when a profession is picked. Forever has its own recipes even for gathering skills (Camp Chair for Skinning, Fish Bowl for Fishing). In the main menu as "Crafting", and linked from the roster and each character's Professions section. Below 760px the menu gets its own row under the guild name so all five links fit.
- /news: Markdown posts in content/news/, written in Swedish.
- /nytt ("Nytt på sajten"): changelog for members, one Markdown file per change in content/changelog/ (title, date, optional link to the page; one or two sentences in Swedish, src/lib/changelog.ts). Only changes a member would notice, no small fixes or tech. Linked from the footer, not the main menu; the front page shows the three newest under Våra klasser, with a "Visa allt nytt" link in the section heading. Add an entry in the same change as each new feature, and let Adam approve the wording.
- Applications were removed on purpose (may come back later).
- /fishing: fish catches. Biggest this week and of all time, weekly winners (ISO weeks, Monday–Sunday), a table per fisher and every catch by date, filterable by fisher (`?who=`). "This week" is fixed at build time (hourly).
- /fishing/register: form to add a catch. The site has no server, so "Save on GitHub" opens GitHub's new-file page with content/catches/<date>-<name>-<fish>.json filled in (repo and branch in guild.config.ts `github`); committing to main deploys it. Without write access GitHub offers a pull request. The form fills itself from a pasted guild chat line or from URL params (character, fish, weight, date, time, zone).
- Catches (src/lib/fishing.ts): JSON files in content/catches/, read at build like news. Required: character, fish, date (YYYY-MM-DD); optional: weight (lb, otherwise read from names like "15 Pound Mud Snapper"), time, zone. Invalid files are skipped with a build-log warning. `character` is the in-game name ("Börje") or full name; it matches a roster member by slug, or by a first name only one member has, otherwise it shows as plain text.
- The casta-fishing WoW addon lives in addons/casta-fishing (install by copying that folder into the game's Interface\AddOns). The build zips it to public/casta-fishing.zip (scripts/zip-addon.mjs, gitignored), and /fishing links the zip and the folder on GitHub. It posts big catches in guild chat as `[Casta Fishing] caught [15 Pound Mud Snapper] (15 lb) in Zone on 2026-12-01 21:14` (parseChatLine reads that format; keep them in step), and `/cfish register` shows a copyable link to the register page with the catch filled in. Addons can't reach the internet and Blizzard's API has no guild notes, so registering stays a manual step (decided 2026-12-01).

## Stack

- React 19 + TanStack Start, built as a fully static site and hosted on GitHub Pages (decided 2026-12-01; plan in docs/github-pages-plan.md). There is no server at runtime: no server functions, no Refresh button.
- Data flow: `npm run fetch-data` (scripts/fetch-data.mjs → src/server/snapshot.ts, run through Vite's runnerImport) calls Blizzard and writes public/data/roster.json, public/data/character/<slug>.json, public/data/talents/<classId>.json, public/data/events.json, public/data/leaderboards.json, public/data/firsts.json, public/data/crafting.json and public/data/recipes/<profession>.json (gitignored). Loaders read those via src/lib/data.ts (disk while prerendering, fetch in the browser). Only members with saved data get a page; anything else falls through to 404.html (the SPA shell), which shows the right not-found page.
- Prerender: vite.config.ts lists every page explicitly (crawling is off: it writes percent-encoded folder names, and Pages looks up the plain UTF-8 name). Base path comes from BASE_PATH (the workflow sets it from actions/configure-pages, "/<repo>" on github.io).
- Deploy: .github/workflows/deploy.yml runs hourly at :17, on push to main and on demand. The hourly run is started by an external cron job calling workflow_dispatch with a fine-grained token, because GitHub never fired the repo's `schedule` trigger (checked 2026-12-02); the cron line stays as a backup. Each run: restore store.json from the `data` branch, npm run build (fetch-data + vite build), force-push store.json to `data` as one commit, deploy dist/client to Pages. Secrets BLIZZARD_CLIENT_ID / BLIZZARD_CLIENT_SECRET; the run fails without them rather than deploying demo data.
- Storage: key-value store in one JSON file (src/server/db.ts), default .data/store.json (DATA_FILE). It holds level history, which Blizzard doesn't have, so it must persist (the `data` branch). Keep the batched API (getMany, getPrefix, Writes.flush()) so moving to a remote database later stays cheap.
- 3D models: the data run fetches /appearance (race, gender, customization choices, item ids), looks up display ids and inventory types on Wowhead (www.wowhead.com/forever/item={id}&xml, saved 30 days as `wowhead:{itemId}`, src/server/appearance.ts), then opens Wowhead's viewer in headless Chromium (Playwright) behind a local server that saves every file it asks for under public/modelviewer/ (gitignored; src/server/modelviewer.ts). Wowhead's file server (wow.zamimg.com) sends no CORS headers and Pages can't proxy, which is why the files are saved. public/modelviewer/captured.json lists each model's files; unchanged models are skipped, and the workflow keeps the folder in the Actions cache. The saved viewer.min.js is patched so visitors' browsers never call Wowhead. Only characters with saved files get `model` in their JSON. Pages has a 1 GB site limit; each race/gender model is about 30 MB.
- Known: the 404 shell logs React hydration error #418 in the console (TanStack's shell body is empty); React recovers and the page renders correctly.
- Dependencies are pinned to releases at least two weeks old when they were added.

## Commands

- `npm run dev` – fetch-data, then Vite dev. Without API credentials the site shows demo data (src/server/mock.ts).
- `npm run fetch-data` – fetch from Blizzard (or demo data) into public/data and .data/store.json.
- `npm run build` – fetch-data + static build to dist/client.
- `npm run preview` – serves dist/client like GitHub Pages (scripts/serve-static.mjs, 404.html fallback).
- `npm run typecheck` – tsc.
- `npm run mock-api` – fake Blizzard API on :8790 for testing the real code path; see the top of scripts/mock-blizzard.mjs.

Settings live in .env (copy .env.example); vite.config.ts loads it into process.env.

## Blizzard API (WoW: Forever)

- Free, client-credentials OAuth. Secrets: BLIZZARD_CLIENT_ID / BLIZZARD_CLIENT_SECRET in .env.
- Undocumented for Forever. Community-confirmed namespaces: profile-forever-eu, static-forever-eu, dynamic-forever-eu.
- Characters are realmless: slug is {name}-{surname} lowercase, e.g. börje-blyhagel. They appear from level 10, after logging out once.
- Guild: /data/wow/guild/{slug} and /roster in the profile namespace. Roster levels lag, so real levels come from character profiles (kept fresh by each data run, stored under level:{slug}).
- Appearance: /profile/wow/character/{slug}/appearance works on Forever: customizations as option/choice ids (the same ids Wowhead's viewer takes) and item ids per slot, no display ids.
- Item icons: /data/wow/media/item/{id}, falling back from Forever to Classic Era (classic1x) to retail.
- All response parsing in src/server/character.ts is defensive: missing fields render as "not available yet", never crash. Talents, professions and PvP are the least certain endpoints. Keep it that way.

## Limits

Blizzard allows 36,000 calls an hour and 100 a second per client. A normal hourly run uses a few hundred, so the caps below are safety margins, not tight limits, and can be raised when they hold data back:

- CHARACTERS_PER_RUN (40): members refreshed per data run, oldest `checked:{slug}` first.
- SUBREQUEST_BUDGET (44): Blizzard calls per character per run; icons left over are fetched next run.
- CLASSES_PER_RUN (9, every class): talent layouts fetched per run, about 60 calls per class.
- RECIPE_CALL_BUDGET (600): Blizzard calls per run for recipe details and their icons.
- bnet() runs at most 6 calls at a time.

## Caching

Roster is fetched every run; characters 50 min (just under the hourly schedule); icons and class/race names 30 days (configurable in .env). If Blizzard fails, the last saved data is shown with a "stale" notice.

## Design

- Brief: look like Blizzard's armory, Warcraft feel. Dark blue-black, gold, Horde red accents.
- Type: Cinzel (display) and Alegreya Sans (body) from Google Fonts. All styling in src/styles.css with tokens in :root.
- The paper-doll armory is the one bold element; keep everything else quiet. No Blizzard logos or artwork beyond what the API returns (item icons, character renders, class icons from render.worldofwarcraft.com), plus the 3D character models from Wowhead's viewer (decided 2026-12-01).
- Copy: Swedish, sentence case, plain verbs, errors say what happened and what to do.
- Member names: full name (fullName in src/lib/format.ts) in lists, boards, the feed, the group photo and anywhere several members appear; first name alone only where it's obvious which character is meant, like sentences on the character's own page (decided 2026-12-04).

## Guild settings

src/guild.config.ts: name, tagline, rank names (API only gives numbers; unnamed ranks show as "Rank N"), Discord link.

## Verified against the real API (2026-12-01)

/character/börje-blyhagel was checked field by field against the raw responses: summary, equipment, media, statistics, specializations, professions, achievements and pvp-summary all parse correctly. Notes from the real data:

- Equipment has no item level, so slots show the slot name instead.
- Items flag is_subclass_hidden (rings, neck, trinkets, cloak, shirt); the tooltip hides the subclass then, like the game.
- pvp_rank is a number (0 = none). Rank names per number are not confirmed, so it shows "Rank N".
- pvp_map_statistics feeds the Battlegrounds table in the PvP section (played, won, lost, win rate). Data saved before this was added has no battlegrounds field; the table hides until the next fetch.
- Talent tree layouts come from /data/wow/talent-tree/{tree}/playable-specialization/{spec} (src/server/talents.ts), saved 30 days. Forever has its own talents, so no Classic talent database. Quirks: display_col keeps counting across a class's trees (1–4, 7–10, 14–17), a few nodes have raw positions ten times too large, and locked_by sometimes points at the talent below; talents.ts normalizes all three. Without a layout the page lists the talents instead.
- Hunter pets: /hunter-pets (fetched only for hunters) gives name, level, creature, active/stabled and a creature display id. Family (Bear, Cat) comes from /data/wow/creature/{id} and the render from /data/wow/media/creature-display/{id} (render.worldofwarcraft.com), saved 30 days as `petcreature:{creatureId}:{displayId}`. Warlock demons and other classes' pets aren't in the API.
- Reputations: /reputations gives faction (name, id) and standing (tier 0 = Hated to 7 = Exalted, value of max within the tier). Shown grouped like the game's reputation pane (REP_GROUPS in src/components/CharacterSections.tsx by faction id); Forever's own factions (Powderfuse, Earthen Ring, Darkspear Raiders and others) go under Other. No reputation leaderboard (decided 2026-12-03).
- Dungeons: Forever has no per-dungeon achievements, only Novice/Experienced/Master Spelunker, whose criteria list every dungeon (completed or not, no time). Boss firsts use the Boss Kills statistics instead, which hold only each dungeon's last boss (two in City of Dalaran and Scarlet Monastery Cathedral; none for the other Scarlet Monastery wings), so /firsts shows them under "Dungeons" as first through each dungeon (decided 2026-12-03). Forever's own dungeons (Krol'dok Stronghold, The Drowned City, Excavation Site: Wetlands, Hall of Thanes) have no Boss Kills statistic, only Spelunker criteria without time, so /firsts covers classic dungeons only and says so (decided 2026-12-08).
- Recipes (checked 2026-12-21): /data/wow/recipe/{id} answers in static-forever-eu (Classic Era 404s) with name, reagents with quantity, crafted_item and crafted_quantity; enchants have description and no crafted item. /data/wow/item/{id} preview_item has the full tooltip (consumables have inventory type NON_EQUIP, not shown, and requirements.skill like "Requires First Aid (1)").
- Not used yet: the ammo slot.
