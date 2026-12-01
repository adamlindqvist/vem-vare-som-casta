# VEM VARE SOM CASTA – guildsajt

Guildsajt för WoW: Forever (EU, PvP) byggd med React och TanStack Start. Sajten byggs till statiska sidor och hostas på GitHub Pages; ett GitHub Actions-jobb hämtar ny data och bygger om den varje timme. Den visar guildens roster, en armory per medlem (gear med tooltips, stats, talanger, yrken, achievements, PvP och levelhistorik) och nyheter.

All data kommer från Blizzards API, som är gratis.

## Kom igång lokalt

Kräver Node 22.13 eller senare.

```bash
npm install
npx playwright install chromium-headless-shell   # för 3D-modellerna, en gång
npm run dev          # http://localhost:3000
```

`npm run dev` kör först `npm run fetch-data`, som hämtar data från Blizzard och skriver JSON-filerna som sidorna läser (`public/data/`). Utan API-nyckel blir det demodata (påhittade medlemmar). Cache och levelhistorik sparas i `.data/store.json`. Radera filen för att tömma cachen.

3D-modellerna (knappen "Visa i 3D" på karaktärssidan) använder Wowheads 3D-visare. Wowheads server låter inte andra sajter hämta filerna i webbläsaren, så `fetch-data` öppnar visaren i en osynlig Chromium och sparar filerna den behöver i `public/modelviewer/`. Utan Chromium hoppas det steget över och sidorna visar bara bilden av karaktären.

För att använda riktig data: kopiera `.env.example` till `.env` och fyll i nyckeln. Där finns även övriga inställningar med sina standardvärden.

```bash
npm run build && npm run preview   # statiska sajten i dist/client, serverad som GitHub Pages gör
```

## Skaffa en API-nyckel (gratis)

1. Logga in på https://develop.battle.net och gå till **API Access**.
2. Skapa en client. Redirect-URL behövs inte.
3. Lokalt: lägg dem i `.env`. På GitHub: lägg dem som secrets (se Driftsättning). Secreten används bara när data hämtas och hamnar aldrig på sajten.

## Driftsättning (GitHub Pages)

`.github/workflows/deploy.yml` körs varje timme (17 minuter över), vid varje push till `main` och manuellt (Actions → Deploy → Run workflow). Det hämtar data, bygger alla sidor och publicerar dem.

Engångsinställningar i GitHub-repot (måste vara publikt för gratis Pages):

1. Settings → Secrets and variables → Actions: lägg till `BLIZZARD_CLIENT_ID` och `BLIZZARD_CLIENT_SECRET`.
2. Settings → Pages → Source: **GitHub Actions**.
3. Kör workflowet en gång manuellt. Sajten hamnar på `https://<användare>.github.io/<repo>/`.

Sparad data (cache och levelhistorik) ligger i `store.json` på grenen `data`, som skrivs över med en enda commit varje körning. Radera grenen för att börja om från noll.

Varje körning uppdaterar upp till 40 medlemmar (`CHARACTERS_PER_RUN`), de med äldst data först, så rostern visar rätt level fast Blizzards roster släpar efter. Bara medlemmar får en karaktärssida; nya medlemmar dyker upp inom en timme.

GitHub stänger av schemalagda körningar i publika repon efter 60 dagar utan aktivitet. Då räcker det med en commit (t.ex. en nyhet) eller att slå på det igen under Actions.

## Bra att veta om Forever-API:t

- Blizzard har inte dokumenterat Forever-API:t än. Sajten använder de namespaces communityn har bekräftat (`profile-forever-eu`, `static-forever-eu`). Om Blizzard byter namn ändrar du `BLIZZARD_GAME_VERSION` i `.env`.
- Karaktärer har inga realms, bara förnamn och efternamn. URL:en blir `/character/börje-blyhagel`.
- Karaktärer syns först från level 10, och först efter att de har loggat ut en gång.
- Delar som API:t inte returnerar visas som "inte tillgängligt än" i stället för att sidan går sönder.
- Levelhistorik finns inte i Blizzards API. Sajten sparar en punkt varje gång en karaktär byter level, så grafen växer från den dag sajten startar.

## Cache

| Data | Sparas i | Ändras i `.env` |
| --- | --- | --- |
| Roster | hämtas varje körning | – |
| Karaktär | 50 min (strax under en timme, så varje körning hinner med alla) | `CHARACTER_CACHE_MINUTES` |
| Item-ikoner, klass- och rasnamn | 30 dagar | – |

Sidorna visar "Updated … ago · updates every hour". Om Blizzard inte svarar visas senast sparade data med en notis.

## Nyheter

Nyheter är Markdown-filer i `content/news/`. Filnamnet blir adressen. En push till `main` publicerar dem direkt.

```markdown
---
title: Raid på fredag
date: 2026-12-05
author: Gunnel
---

Texten här. **Markdown** fungerar.
```

De två exempelposterna kan tas bort.

## Guildinställningar

`src/guild.config.ts` innehåller namn, tagline, ranknamn och Discord-länk. Ranker utan namn visas som "Rank 2", "Rank 3" osv.

## Testa mot ett låtsas-API

`scripts/mock-blizzard.mjs` är ett påhittat Blizzard-API för att testa den riktiga API-koden utan nyckel. Instruktioner står överst i filen.

## Struktur

```
content/news/              Nyhetsposter (Markdown)
src/guild.config.ts        Guildinställningar
src/routes/                Sidor: start, roster, character/$slug, news
src/components/            Paper doll, item-tooltip, flikar, "Updated"-rad
src/lib/data.ts            Laddar JSON-filerna som sidorna visar
src/server/                Körs bara när data hämtas: Blizzard-klient, JSON-lagring, tolkning av API-svar, demodata
src/server/snapshot.ts     Det `npm run fetch-data` gör
scripts/                   fetch-data, statisk förhandsvisning, låtsas-API
.github/workflows/         Timvis hämtning, bygge och publicering
src/styles.css             All styling
.env.example               Inställningar (kopiera till .env)
```
