# Plan: host the site on GitHub Pages

Status: implemented 2026-12-01, not yet deployed (waiting for the GitHub repo). Written 2026-12-01.

## Goal

Serve the site as static files from GitHub Pages. A scheduled GitHub Actions workflow fetches guild data from the Blizzard API, saves it, builds every page and deploys. There is no running server: the Blizzard secret only exists inside the workflow.

## What changes for visitors

| Today | After |
|---|---|
| Data refreshed by a 15-min timer, plus a Refresh button | Data refreshed by each scheduled run (every 60 min); no Refresh button |
| Any character slug gets a page | Only current guild members get a page; other slugs show a "not in the guild" page |
| "Updated X ago" plus Refresh | "Updated 23 minutes ago · updates every hour" (hover shows the exact time) |
| Stale notice says "try refreshing" | Stale notice says the data will update on the next run |

Unchanged: front page, roster search, filter and sort (already client-side, state in the URL), the character sheet and tabs, news, demo mode, the mock API.

## Architecture

```
GitHub Actions (cron every 60 min, on push to main, on manual run)
  1. check out main + the `data` branch (holds store.json)
  2. npm run fetch-data   → updates store.json from Blizzard, writes public JSON snapshots
  3. commit store.json to the `data` branch (one squashed commit)
  4. npm run build        → prerenders every page to static HTML
  5. deploy to GitHub Pages
```

### Why a `data` branch with a JSON store

The site records **level history** itself (Blizzard has none), so the cache can't simply be thrown away between runs. Actions' cache expires and can be evicted, so it isn't safe for this. A JSON file committed to its own branch lasts, can be diffed, and stays off `main`. The branch is force-pushed as a single commit, so its history doesn't grow.

## Steps

### 1. Swap the storage backend (`src/server/db.ts`)

- Replace node:sqlite with a JSON-file store: load `DATA_FILE` (default `.data/store.json`) into a `Map` and write it back in `Writes.flush()`.
- Keep the API exactly as it is (`getMany`, `getPrefix`, `Writes`, `isFresh`, `Entry`), so `guild.ts`, `character.ts`, `warm.ts`, `history.ts` and `lookups.ts` don't change.
- Write to a temp file and then rename it, so a crashed run can't leave half a file.
- No import of the old `.data/guild.db`: start fresh (decided).

### 2. Add a data-fetch script (`scripts/fetch-data.ts`, `npm run fetch-data`)

Reuses the existing server modules:

1. `loadRoster({ force: true })` (falls back to saved data, marked stale, if Blizzard fails).
2. For members whose character data is older than `CHARACTER_CACHE_MINUTES`, call `getCharacter(slug)`. Oldest first, at most **40 per run** (replaces the 30-member warm cap; keeps the quota protection). Set `CHARACTER_CACHE_MINUTES` to 60 so every member is refreshed each run when the guild has 40 or fewer members. `bnet()`'s concurrency gate (6) and `SUBREQUEST_BUDGET` stay as they are.
3. Write public snapshots for the pages:
   - `public/data/roster.json`: the `RosterData` that `getRoster()` returns (with real levels merged in).
   - `public/data/character/<slug>.json`: one `CharacterData` per member, built from the store (no extra API calls for members not refreshed this run).
   - `public/data/members.json`: the list of slugs, used by the prerender step.
4. Demo mode (no credentials): writes the demo roster and characters from `mock.ts`, so `npm run dev` and builds without secrets still work.

`warm.ts` folds into this script (or the script calls it), and the `setInterval` in `src/server.ts` goes away.

Running TypeScript scripts: the server modules use extensionless imports, so plain `node` can't run them on Node 22.13. Add `tsx` as a dev dependency, pinned to a release at least two weeks old.

### 3. Point loaders at the JSON snapshots

- Add `src/lib/data.ts` with `loadJson<T>(path)`. On the server (during prerender) it reads from `public/data/…`; in the browser it fetches `${BASE_URL}data/…`. Use TanStack's `createIsomorphicFn` if this version has it, otherwise check `typeof window`.
- `routes/index.tsx` and `routes/roster.tsx`: `loader: () => loadJson('roster.json')`.
- `routes/character.$slug.tsx`: `loadJson('character/<slug>.json')`; a missing file means `notFound()`.
- Delete `src/functions/guild.ts` and `src/functions/character.ts` (server functions can't run on Pages).

### 4. Prerender every page

- Turn on TanStack Start's prerendering in `vite.config.ts` (check the exact option names for the pinned version): `/`, `/roster`, `/news`, each `/news/<slug>`, and each `/character/<slug>` from `members.json`.
- Build a `404.html` (Pages serves it for any unknown path). It renders the "not found" page. On `/character/…` paths the text explains that only current guild members have a page and that new members show up within an hour.
- **Base path:** no custom domain for now (decided), so the site lives at `https://<user>.github.io/<repo>/`. Read the base from a `BASE_PATH` env var (default `/`, so local dev is unchanged) and use it for Vite `base`, the router `basepath` and JSON fetches. The workflow sets it from the repo name (`/${{ github.event.repository.name }}/`), so the repo can be named anything. A custom domain later means removing that one variable.

### 5. UI changes

- Replace `RefreshButton` with a small `UpdatedAt` component: "Updated 23 minutes ago · updates every hour", with the exact time in a `<time dateTime>` title, re-rendered every 30 s as today. Shown on the front page, the roster and each character page, where the Refresh button is now.
- Remove `refreshRoster` / `refreshCharacter` and `REFRESH_COOLDOWN_MINUTES`.
- `DataNotices` stale text: "Blizzard's API didn't respond on the last update, so this is saved data from X ago. It updates again automatically within an hour."
- Remove the `src/server.ts` entry (the timer); plain TanStack Start build.

### 6. Workflow (`.github/workflows/deploy.yml`)

- Triggers: `schedule: '17 * * * *'` (hourly; an odd minute avoids GitHub's busiest top-of-hour slot), `push` to `main`, `workflow_dispatch`.
- `concurrency: { group: pages, cancel-in-progress: false }`, so runs never overlap and write the store twice.
- Permissions: `contents: write` (data branch), `pages: write`, `id-token: write`.
- Secrets: `BLIZZARD_CLIENT_ID`, `BLIZZARD_CLIENT_SECRET` in repo Settings → Secrets. Other settings (`GUILD_SLUG`, cache minutes) as repo variables, falling back to the defaults in `config.ts`.
- Steps: checkout `main` → checkout `data` into `.data/` (create the branch on first run) → setup Node 22 with npm cache → `npm ci` → `npm run fetch-data` → commit `.data/store.json` to `data` as an orphan commit and force-push → `npm run build` → `actions/upload-pages-artifact` → `actions/deploy-pages`.
- If Blizzard fails, still build and deploy (the stale flag shows on the site). If the build fails, the previous deploy stays live.
- Pin every action to a release at least two weeks old.

### 7. Docs

- `AGENTS.md`: stack (static, GitHub Pages, no server), storage (JSON store on the `data` branch), the workflow, the removed Refresh button, the members-only character pages. Remove the "hosting not decided" line.
- `README.md` and `.env.example`: new commands (`fetch-data`), removed settings.

## Verifying

1. `npm run typecheck`.
2. Demo: `npm run fetch-data && npm run build && npm run preview`. Every page renders, roster filters work, an unknown character shows the 404 page.
3. Real code path: `npm run mock-api` + `fetch-data` twice. The second run should only fetch stale characters, and level history should survive between runs.
4. Serve `dist/` with a plain static server (no Node logic) under the chosen base path, and click through everything, including navigating in the browser (client-side loaders fetch the JSON).
5. First real run via `workflow_dispatch`, then check the Pages URL and that the `data` branch has one commit.

## Decisions (Adam, 2026-12-01)

1. **Repo visibility:** public is OK. The secret stays private in GitHub Secrets.
2. **Update interval:** every 60 minutes, with the update time shown on the page.
3. **Domain:** no custom domain for now; `<user>.github.io/<repo>`. Adam creates the repo.
4. **Existing local history:** start fresh.

## Known limits

- Scheduled runs can start several minutes late when GitHub is busy.
- GitHub disables scheduled workflows in public repos after 60 days without activity. It's unclear whether the bot's commits to `data` count. A news post now and then resets the timer, or it can be re-enabled with one click under Actions.
- A new member gets a page on the first run after they appear on the roster (level 10+, logged out once).
