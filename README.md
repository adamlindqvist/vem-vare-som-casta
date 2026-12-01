# VEM VARE SOM CASTA – guildsajt

Guildsajt för WoW: Forever (EU, PvP) byggd med React och TanStack Start. Var den ska hostas är inte bestämt än; just nu körs den lokalt. Den visar guildens roster, en armory per medlem (gear med tooltips, stats, talanger, yrken, achievements, PvP och levelhistorik) och nyheter.

All data kommer från Blizzards API, som är gratis.

## Kom igång lokalt

Kräver Node 22.13 eller senare.

```bash
npm install
npm run dev          # http://localhost:3000
```

Utan API-nyckel visar sajten demodata (påhittade medlemmar). Sajten körs i Node och sparar cache och levelhistorik i en lokal SQLite-fil, `.data/guild.db` (Nodes inbyggda `node:sqlite`). Radera filen för att tömma cachen.

För att använda riktig data: kopiera `.env.example` till `.env` och fyll i nyckeln. Där finns även övriga inställningar med sina standardvärden.

```bash
npm run build && npm run preview   # produktionsbygget, lokalt
```

## Skaffa en API-nyckel (gratis)

1. Logga in på https://develop.battle.net och gå till **API Access**.
2. Skapa en client. Redirect-URL behövs inte.
3. Använd client ID och secret enligt nedan. Secreten används bara på servern och når aldrig webbläsaren.

En bakgrundstimer körs var 15:e minut (första gången strax efter start) och uppdaterar levels för upp till 30 medlemmar per körning, de med äldst data först. Då behöver besökare aldrig vänta på det, och rostern visar rätt level fast Blizzards roster släpar efter.

## Bra att veta om Forever-API:t

- Blizzard har inte dokumenterat Forever-API:t än. Sajten använder de namespaces communityn har bekräftat (`profile-forever-eu`, `static-forever-eu`). Om Blizzard byter namn ändrar du `BLIZZARD_GAME_VERSION` i `.env`.
- Karaktärer har inga realms, bara förnamn och efternamn. URL:en blir `/character/börje-blyhagel`.
- Karaktärer syns först från level 10, och först efter att de har loggat ut en gång.
- Delar som API:t inte returnerar visas som "inte tillgängligt än" i stället för att sidan går sönder.
- Levelhistorik finns inte i Blizzards API. Sajten sparar en punkt varje gång en karaktär byter level, så grafen växer från den dag sajten startar.

## Cache och Refresh-knappen

| Data | Sparas i | Ändras i `.env` |
| --- | --- | --- |
| Roster | 60 min | `ROSTER_CACHE_MINUTES` |
| Karaktär | 180 min | `CHARACTER_CACHE_MINUTES` |
| Item-ikoner, klass- och rasnamn | 30 dagar | – |

Refresh-knappen hämtar färsk data direkt. Eftersom sajten är publik måste data vara minst 5 minuter gammal innan den kan hämtas igen (`REFRESH_COOLDOWN_MINUTES`). Om Blizzard inte svarar visas senast sparade data med en notis.

## Nyheter

Nyheter är Markdown-filer i `content/news/`. Filnamnet blir adressen.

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
content/news/          Nyhetsposter (Markdown)
src/guild.config.ts    Guildinställningar
src/server.ts          Server-entry: webbsidor + bakgrundstimer
src/routes/            Sidor: start, roster, character/$slug, news
src/components/        Paper doll, item-tooltip, flikar, Refresh-knapp
src/functions/         Server functions som sidorna anropar
src/server/            Blizzard-klient, SQLite-lagring, tolkning av API-svar, demodata
src/styles.css         All styling
.env.example           Inställningar (kopiera till .env)
```
