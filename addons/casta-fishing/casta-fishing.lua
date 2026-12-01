-- Casta Fishing
-- Tracks fishing and flashes a big on-screen message when a fished item
-- can be held in the off-hand (e.g. "15 Pound Mud Snapper").

local ADDON_NAME = ...

-- Equip slots that count as "can be held in the off-hand"
local OFFHAND_EQUIP_LOCS = {
    INVTYPE_HOLDABLE = true,      -- "Held In Off-hand" (big fish, orbs, etc.)
    INVTYPE_WEAPONOFFHAND = true, -- off-hand weapons
    INVTYPE_SHIELD = true,        -- shields
}

-- Fishing spell IDs (all ranks, Classic)
local FISHING_SPELL_IDS = {
    [7620] = true, [7731] = true, [7732] = true, [18248] = true,
    [33095] = true, [51294] = true, [88868] = true, [131474] = true,
}

local GetSpellInfoCompat = GetSpellInfo or function(id)
    local info = C_Spell and C_Spell.GetSpellInfo and C_Spell.GetSpellInfo(id)
    return info and info.name
end
local FISHING_NAME = GetSpellInfoCompat(7620) or "Fishing"

local GetItemInfoInstantCompat = GetItemInfoInstant
    or (C_Item and C_Item.GetItemInfoInstant)

-- The guild site's "Register a catch" page; /cfish register links here with the catch filled in.
local DEFAULT_SITE = "https://adamlindqvist.github.io/vem-vare-som-casta"

local defaults = {
    enabled = true,
    sound = true,
    guildPost = true,
    site = DEFAULT_SITE,
    last = nil, -- the last big catch, for /cfish register
    casts = 0,
    catches = 0,
    offhandCatches = 0,
    log = {},
}

local db
local isFishing = false
local lastFishingTime = 0

local function Print(msg)
    DEFAULT_CHAT_FRAME:AddMessage("|cff33ccff[Casta Fishing]|r " .. msg)
end

---------------------------------------------------------------------------
-- Flash frame
---------------------------------------------------------------------------
local flash = CreateFrame("Frame", "CastaFishingFlashFrame", UIParent)
flash:SetSize(800, 120)
flash:SetPoint("CENTER", UIParent, "CENTER", 0, 220)
flash:SetFrameStrata("HIGH")
flash:Hide()

local title = flash:CreateFontString(nil, "OVERLAY")
title:SetFont(STANDARD_TEXT_FONT, 36, "THICKOUTLINE")
title:SetPoint("TOP", flash, "TOP", 0, 0)
title:SetTextColor(1, 0.82, 0)
title:SetText("OFF-HAND CATCH!")

local itemText = flash:CreateFontString(nil, "OVERLAY")
itemText:SetFont(STANDARD_TEXT_FONT, 26, "OUTLINE")
itemText:SetPoint("TOP", title, "BOTTOM", 0, -8)

-- Pulse animation: fade in/out repeatedly
local pulse = flash:CreateAnimationGroup()
pulse:SetLooping("BOUNCE")
local fade = pulse:CreateAnimation("Alpha")
fade:SetFromAlpha(1)
fade:SetToAlpha(0.15)
fade:SetDuration(0.35)
fade:SetSmoothing("IN_OUT")

local FLASH_DURATION = 6
local hideTimer

local function ShowFlash(itemLink, itemName)
    itemText:SetText(itemLink or itemName or "")
    flash:SetAlpha(1)
    flash:Show()
    pulse:Stop()
    pulse:Play()

    if db.sound then
        PlaySound(SOUNDKIT and SOUNDKIT.RAID_WARNING or 8959, "Master")
    end

    if hideTimer then hideTimer:Cancel() end
    hideTimer = C_Timer.NewTimer(FLASH_DURATION, function()
        pulse:Stop()
        flash:Hide()
        hideTimer = nil
    end)
end

---------------------------------------------------------------------------
-- Item check
---------------------------------------------------------------------------
local function IsOffhandItem(link)
    if not link or not GetItemInfoInstantCompat then return false end
    local _, _, _, equipLoc = GetItemInfoInstantCompat(link)
    return equipLoc and OFFHAND_EQUIP_LOCS[equipLoc] or false
end

-- "15 Pound Mud Snapper" -> 15
local function WeightFromName(name)
    local w = name and name:match("(%d+[%.,]?%d*)%s*[Pp]ound")
    return w and tonumber((w:gsub(",", "."))) or nil
end

---------------------------------------------------------------------------
-- Guild chat + register link
---------------------------------------------------------------------------
-- Posts e.g. "[Casta Fishing] caught [15 Pound Mud Snapper] (15 lb) in Stranglethorn Vale on 2026-12-01 21:14".
-- The guild site's register page can read this line when it's pasted in.
local function PostToGuild(entry)
    if not db.guildPost or not IsInGuild() then return end
    local msg = "[Casta Fishing] caught " .. (entry.link or ("[" .. entry.name .. "]"))
    if entry.weight then msg = msg .. (" (%s lb)"):format(entry.weight) end
    if entry.zone and entry.zone ~= "" then msg = msg .. " in " .. entry.zone end
    msg = msg .. " on " .. entry.date .. " " .. entry.clock
    SendChatMessage(msg, "GUILD")
end

local function UrlEncode(s)
    return (tostring(s):gsub("[^%w%-%._~]", function(c) return ("%%%02X"):format(c:byte()) end))
end

local function RegisterUrl(entry)
    local parts = {
        "character=" .. UrlEncode(entry.character),
        "fish=" .. UrlEncode(entry.name),
        "date=" .. entry.date,
        "time=" .. UrlEncode(entry.clock),
    }
    if entry.weight then table.insert(parts, "weight=" .. UrlEncode(entry.weight)) end
    if entry.zone and entry.zone ~= "" then table.insert(parts, "zone=" .. UrlEncode(entry.zone)) end
    return db.site:gsub("/+$", "") .. "/fishing/register?" .. table.concat(parts, "&")
end

-- A small box with the link selected, ready for Ctrl+C (the game can't open a browser).
local copyBox
local function ShowCopyBox(text)
    if not copyBox then
        copyBox = CreateFrame("Frame", "CastaFishingCopyFrame", UIParent, BackdropTemplateMixin and "BackdropTemplate" or nil)
        copyBox:SetSize(560, 90)
        copyBox:SetPoint("CENTER", 0, 120)
        copyBox:SetFrameStrata("DIALOG")
        if copyBox.SetBackdrop then
            copyBox:SetBackdrop({
                bgFile = "Interface\\DialogFrame\\UI-DialogBox-Background",
                edgeFile = "Interface\\DialogFrame\\UI-DialogBox-Border",
                tile = true, tileSize = 32, edgeSize = 24,
                insets = { left = 6, right = 6, top = 6, bottom = 6 },
            })
        end
        local label = copyBox:CreateFontString(nil, "OVERLAY", "GameFontNormal")
        label:SetPoint("TOP", 0, -14)
        label:SetText("Press Ctrl+C, then paste the link in your browser")
        local edit = CreateFrame("EditBox", nil, copyBox, "InputBoxTemplate")
        edit:SetSize(510, 24)
        edit:SetPoint("BOTTOM", 0, 18)
        edit:SetAutoFocus(true)
        edit:SetScript("OnEscapePressed", function() copyBox:Hide() end)
        edit:SetScript("OnEnterPressed", function() copyBox:Hide() end)
        -- Keep the text from being edited away; re-select it instead.
        edit:SetScript("OnTextChanged", function(self, userInput)
            if userInput then self:SetText(copyBox.text); self:HighlightText() end
        end)
        copyBox.edit = edit
        local close = CreateFrame("Button", nil, copyBox, "UIPanelCloseButton")
        close:SetPoint("TOPRIGHT", -2, -2)
        table.insert(UISpecialFrames, "CastaFishingCopyFrame") -- Escape closes it
    end
    copyBox.text = text
    copyBox:Show()
    copyBox.edit:SetText(text)
    copyBox.edit:SetFocus()
    copyBox.edit:HighlightText()
end

local function IsFromFishing()
    if IsFishingLoot and IsFishingLoot() then return true end
    -- Fallback: loot window opened shortly after a fishing channel
    return isFishing or (GetTime() - lastFishingTime) < 3
end

local function HandleLoot()
    if not db.enabled or not IsFromFishing() then return end

    for slot = 1, GetNumLootItems() do
        local link = GetLootSlotLink(slot)
        if link then
            db.catches = db.catches + 1
            local name = link:match("%[(.-)%]")
            local weight = WeightFromName(name)
            if IsOffhandItem(link) or weight then
                db.offhandCatches = db.offhandCatches + 1
                local entry = {
                    name = name,
                    link = link,
                    weight = weight,
                    character = UnitName("player"),
                    zone = GetRealZoneText and GetRealZoneText() or GetZoneText(),
                    date = date("%Y-%m-%d"),
                    clock = date("%H:%M"),
                    time = time(),
                }
                table.insert(db.log, 1, entry)
                while #db.log > 50 do table.remove(db.log) end
                db.last = entry
                ShowFlash(link, name)
                PostToGuild(entry)
                Print("Caught " .. link .. ". Type /cfish register for a link to add it to the guild site.")
            end
        end
    end
    isFishing = false
end

---------------------------------------------------------------------------
-- Events
---------------------------------------------------------------------------
local events = CreateFrame("Frame")
events:RegisterEvent("ADDON_LOADED")
events:RegisterEvent("UNIT_SPELLCAST_CHANNEL_START")
events:RegisterEvent("UNIT_SPELLCAST_CHANNEL_STOP")
events:RegisterEvent("LOOT_OPENED")

local function IsFishingSpell(spellID)
    if spellID and FISHING_SPELL_IDS[spellID] then return true end
    local name = spellID and GetSpellInfoCompat(spellID)
    return name == FISHING_NAME
end

events:SetScript("OnEvent", function(_, event, ...)
    if event == "ADDON_LOADED" then
        if ... ~= ADDON_NAME then return end
        CastaFishingDB = CastaFishingDB or {}
        db = CastaFishingDB
        for k, v in pairs(defaults) do
            if db[k] == nil then
                db[k] = type(v) == "table" and {} or v
            end
        end
        events:UnregisterEvent("ADDON_LOADED")
    elseif not db then
        return
    elseif event == "UNIT_SPELLCAST_CHANNEL_START" then
        local unit, _, spellID = ...
        if unit == "player" and IsFishingSpell(spellID) then
            isFishing = true
            lastFishingTime = GetTime()
            db.casts = db.casts + 1
        end
    elseif event == "UNIT_SPELLCAST_CHANNEL_STOP" then
        local unit, _, spellID = ...
        if unit == "player" and IsFishingSpell(spellID) then
            lastFishingTime = GetTime()
            -- keep isFishing briefly; loot opens right after the channel stops
            C_Timer.After(3, function() isFishing = false end)
        end
    elseif event == "LOOT_OPENED" then
        HandleLoot()
    end
end)

---------------------------------------------------------------------------
-- Slash commands
---------------------------------------------------------------------------
SLASH_CASTAFISHING1 = "/castafishing"
SLASH_CASTAFISHING2 = "/cfish"
SlashCmdList.CASTAFISHING = function(rawMsg)
    local msg = (rawMsg or ""):lower():match("^%s*(.-)%s*$")
    if msg == "test" then
        ShowFlash("|cffffffff[15 Pound Mud Snapper]|r", "15 Pound Mud Snapper")
    elseif msg == "toggle" then
        db.enabled = not db.enabled
        Print("Tracking " .. (db.enabled and "enabled" or "disabled") .. ".")
    elseif msg == "sound" then
        db.sound = not db.sound
        Print("Sound " .. (db.sound and "on" or "off") .. ".")
    elseif msg == "stats" then
        Print(("Casts: %d  Catches: %d  Off-hand catches: %d"):format(
            db.casts, db.catches, db.offhandCatches))
        for i = 1, math.min(5, #db.log) do
            local e = db.log[i]
            Print(("  %s - %s"):format(date("%Y-%m-%d %H:%M", e.time), e.link or e.name))
        end
    elseif msg == "guild" then
        db.guildPost = not db.guildPost
        Print("Posting big catches in guild chat " .. (db.guildPost and "on" or "off") .. ".")
    elseif msg == "register" then
        if db.last then
            ShowCopyBox(RegisterUrl(db.last))
        else
            Print("No big catch yet. Catch one first, then type /cfish register.")
        end
    elseif msg:match("^site") then
        -- Keep the original case of the URL.
        local url = (rawMsg or ""):match("^%s*%S+%s+(%S+)")
        if url then db.site = url end
        Print("Guild site: " .. db.site)
    elseif msg == "reset" then
        db.casts, db.catches, db.offhandCatches, db.log, db.last = 0, 0, 0, {}, nil
        Print("Stats reset.")
    else
        Print("Commands: /cfish test | toggle | sound | guild | register | site <url> | stats | reset")
    end
end
