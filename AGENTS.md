Project context for Claude Code

Guild website for VEM VARE SOM CASTA, a Horde guild on the PvP ruleset of WoW: Forever, EU. Adam is the product owner and makes the decisions. He writes in Swedish; the site itself is in English, except news (see /news).

What it does
Front page: guild name, latest news, class composition.
/roster: every guild member, search, class filter, sorting (state in URL search params), Refresh button.
/character/$slug: armory page styled like the in-game character sheet (gear down both sides, weapons below, character render in the middle), item tooltips in the game's style, tabs for stats, talents, professions, achievements, PvP and level history.
/news: Markdown posts in content/news/. News is in Swedish: posts, the news headings and links (nav, front page, /news), and dates (sv-SE); news markup carries lang="sv".
Applications were removed on purpose (may come back later).
Stack
React 19 + TanStack Start, running on Node (22.13+, uses node:sqlite). Hosting is NOT decided yet (Adam will decide later); Cloudflare was removed on purpose. Develop and verify locally.
Storage: key-value store in a local SQLite file via node:sqlite (src/server/db.ts), default .data/guild.db (DATA_FILE). Keep the batched API (getMany, getPrefix, Writes.flush()) so moving to a remote database later stays cheap.
Server entry src/server.ts: TanStack's fetch handler + a setInterval (every 15 min) that runs warmGuild().
This TanStack Start version uses .validator() on server functions (not .inputValidator()).
Dependencies are pinned to releases at least two weeks old when they were added.
Commands
npm run dev – local dev in Node with the local SQLite file. Without API credentials the site shows demo data (src/server/mock.ts).
npm run build, npm run preview (production build, locally)
npm run typecheck – tsc.
npm run mock-api – fake Blizzard API on :8790 for testing the real code path; see the top of scripts/mock-blizzard.mjs. Settings live in .env (copy .env.example); vite.config.ts loads it into process.env.
Blizzard API (WoW: Forever)
Free, client-credentials OAuth. Secrets: BLIZZARD_CLIENT_ID / BLIZZARD_CLIENT_SECRET in .env.
Undocumented for Forever. Community-confirmed namespaces: profile-forever-eu, static-forever-eu, dynamic-forever-eu.
Characters are realmless: slug is {name}-{surname} lowercase, e.g. börje-blyhagel. They appear from level 10, after logging out once.
Guild: /data/wow/guild/{slug} and /roster in the profile namespace. Roster levels lag, so real levels come from character profiles (kept fresh by the cron job, stored under level:{slug}).
Item icons: /data/wow/media/item/{id}, falling back from Forever to Classic Era (classic1x) to retail.
All response parsing in src/server/character.ts is defensive: missing fields render as "not available yet", never crash. Talents, professions and PvP are the least certain endpoints. Keep it that way.
Limits
The code was first written for Cloudflare's free plan, so it still batches database reads/writes, caps Blizzard calls per character page (SUBREQUEST_BUDGET) and per warm run (30 members), and bnet() has a concurrency gate (6). Keep these; they also protect the API quota and fit whatever host is chosen.

Caching

Roster 60 min, character 180 min, icons and class/race names 30 days (all configurable in .env). Refresh button bypasses the cache but only if data is older than REFRESH_COOLDOWN_MINUTES (public site, protects quota). If Blizzard fails, the last saved data is shown with a "stale" notice.

Design
Brief: look like Blizzard's armory, Warcraft feel. Dark blue-black, gold, Horde red accents.
Type: Cinzel (display) and Alegreya Sans (body) from Google Fonts. All styling in src/styles.css with tokens in :root.
The paper-doll armory is the one bold element; keep everything else quiet. No Blizzard logos or artwork beyond what the API returns (item icons, character renders, class icons from render.worldofwarcraft.com).
Copy: sentence case, plain verbs, errors say what happened and what to do.
Guild settings

src/guild.config.ts: name, tagline, rank names (API only gives numbers; unnamed ranks show as "Rank N"), Discord link.

Verified against the real API (2026-12-01)

/character/börje-blyhagel was checked field by field against the raw responses: summary, equipment, media, statistics, specializations, professions, achievements and pvp-summary all parse correctly. Notes from the real data:
- Equipment has no item level, so slots show the slot name instead.
- Items flag is_subclass_hidden (rings, neck, trinkets, cloak, shirt); the tooltip hides the subclass then, like the game.
- pvp_rank is a number (0 = none). Rank names per number are not confirmed, so it shows "Rank N".
- pvp_map_statistics feeds the Battlegrounds table on the PvP tab (played, won, lost, win rate). Data saved before this was added has no battlegrounds field; the table hides until the next fetch.
- Not used yet: the ammo slot, hunter pets, reputations.
