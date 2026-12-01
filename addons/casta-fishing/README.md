# Casta Fishing

A small WoW: Forever addon for the guild VEM VARE SOM CASTA. It watches your fishing. When you catch something big, it flashes a message on screen, posts the catch in guild chat and helps you add it to the guild site's fishing leaderboard.

## How it works

1. **It notices when you fish.** The addon picks up your Fishing cast and checks the loot window that opens afterwards.
2. **It spots big catches.** A catch counts as big when the item can be held in the off-hand or has a weight in its name, such as *15 Pound Mud Snapper* or *22 Pound Catfish*. Off-hand items include "Held In Off-hand" items, off-hand weapons and shields. Ordinary fish are counted, but nothing else happens.
3. **For a big catch, it:**
   - flashes **OFF-HAND CATCH!** and the item name in large gold text near the top of the screen for 6 seconds, with the raid-warning sound;
   - posts the catch in guild chat:
     `[Casta Fishing] caught [15 Pound Mud Snapper] (15 lb) in Stranglethorn Vale on 2026-12-01 21:14`;
   - saves it in your catch log and as your latest catch, for `/cfish register`.
4. **You register the catch on the guild site.** Addons can't reach the internet, so the leaderboard doesn't update by itself. There are two ways to register:
   - Type `/cfish register`. A box appears with a link to the site's **Register a catch** page, already filled in. Press Ctrl+C, paste the link in your browser and choose **Save on GitHub**.
   - Or open **Fishing → Register a catch** on the site and paste the guild chat line, or fill in the fields by hand.

   Saving on GitHub adds the catch as a file in the site's repository, and the fishing page updates a few minutes later. Without write access to the repository, GitHub offers a pull request instead, and an officer adds it.

The site's fishing page shows the biggest fish this week and of all time, the winners of each week, catches per character and every catch by date.

## Install

1. Close the game, or be ready to reload your UI.
2. Copy the `casta-fishing` folder, with the folder itself and both files in it, into the game's AddOns folder:

   ```
   World of Warcraft\<client folder>\Interface\AddOns\casta-fishing\
       casta-fishing.toc
       casta-fishing.lua
   ```

   `<client folder>` is the folder of the client you play WoW: Forever with, for example `_classic_era_`. The folder name must stay `casta-fishing`, matching the `.toc` file.
3. Start the game. On the character screen, open **AddOns** and make sure **Casta Fishing** is ticked.
4. If the addon is listed as *out of date*, tick **Load out of date AddOns**. The `.toc` lists 16001 (WoW: Forever) and 11507 (Classic Era); if the game has moved on, add your client's version to the `## Interface:` line of `casta-fishing.toc`. To find the version, type this in game:

   ```
   /dump (select(4, GetBuildInfo()))
   ```

5. Type `/cfish test` in game to check that the message shows.

## Commands

`/cfish` and `/castafishing` both work.

| Command | What it does |
| --- | --- |
| `/cfish` | Lists the commands. |
| `/cfish test` | Shows the catch message, so you can check it works. |
| `/cfish register` | Shows a link to the guild site's register page with your latest big catch filled in. |
| `/cfish guild` | Turns posting big catches in guild chat on or off. On by default. |
| `/cfish sound` | Turns the sound on or off. On by default. |
| `/cfish toggle` | Turns the whole addon on or off. On by default. |
| `/cfish stats` | Shows your number of casts, catches and big catches, and your 5 latest big catches. |
| `/cfish site <url>` | Sets the guild site's address, for example `/cfish site https://adamlindqvist.github.io/vem-vare-som-casta`. Without a URL it shows the current one. |
| `/cfish reset` | Clears your stats and catch log. |

## Saved data

Settings, stats and the latest 50 big catches are saved per account in `WTF\Account\<account>\SavedVariables\casta-fishing.lua`, under `CastaFishingDB`. The game writes this file when you log out or type `/reload`.

## Notes

- The date and time in guild chat and in the register link come from your computer's clock.
- The register page matches your in-game name to the guild roster. If two members share a first name, write the full name on the register page.
- The guild chat line has a fixed format that the site's register page reads. If you change the message in `casta-fishing.lua`, update `parseChatLine` in `src/lib/fishing.ts` as well.
