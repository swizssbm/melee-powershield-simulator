# Melee powershield simulator

> **This project was coded entirely with Claude**, Anthropic's AI model, using Claude Code. That covers all of the code, the tests behind the numbers below, and this README. A person came up with the project, decided what it should do and supplied the replays it was tested on.

**Use it online: [powershield simulator](https://swizssbm.github.io/melee-powershield-simulator/) · [Would Z-Powershield have worked?](https://swizssbm.github.io/melee-powershield-simulator/replays.html)**

**Every window, with charts: [melee-powershield-windows](https://github.com/swizssbm/melee-powershield-windows)** has the Dolphin test results for all 25 characters, the script that got them, 37 charts and a PDF report.

**Every other projectile, and real matches: [melee-powershield-data](https://github.com/swizssbm/melee-powershield-data)** compares the [windows against every projectile](https://swizssbm.github.io/melee-powershield-data/) and shows [how powershield attempts went in real replays](https://swizssbm.github.io/melee-powershield-data/matches.html).

Two pages that run in your browser, for NTSC 1.02:

- **Powershield simulator** (`index.html`): Falco's short-hop lasers against 25 characters, frame by frame. Pick a defender, stance, technique and laser. A map shows every press frame against every laser height, and clicking a square plays that press.
- **Would Z-Powershield have worked?** (`replays.html`): give it Slippi replays, a whole folder, or `.zip` files with replays in them. It finds every powershield attempt against a projectile, then plays each one again with a normal press, a Z-powershield or an ADT press, on the same frame and on the frames around it. The charts below that are the same ones as on [the real replays page](https://swizssbm.github.io/melee-powershield-data/matches.html), worked out the same way from your own replays: how many frames each technique gives you, how the attempts went, and which other presses would have worked, by timing, laser height, character, shield health and what the defender was doing. You can filter by all of those and by player, open every attempt and play it back. For Falco's short hop lasers it also counts every one that was fired, by height and by the frame B was pressed, shows on which frame he fast fell for each laser height and timing, and shows the average window for each stance. You choose what counts as low, mid, high, early or late. It also plays every one of those lasers again with all 49 timings Falco could have used, to show how many of them one press would catch, with his real drift or with a neutral, forward or back jump. The timings can count as often as Falcos use them, or all the same.

## Getting started

1. Open [the site](https://swizssbm.github.io/melee-powershield-simulator/). To run it offline instead, download this repository (green **Code** button, then **Download ZIP**), unpack the whole folder and double-click `index.html` or `replays.html`.
2. The first time, choose your own copy of Super Smash Bros. Melee: a plain `.iso` or `.gcm` of the North American version 1.02, the same one Slippi uses.

Nothing gets installed or uploaded. The pages read characters' body shapes and animations out of your disc image, because those belong to the game and can't be included here. The data (about 30 MB) stays in your browser, so you only choose the file once. A button at the bottom of each page removes it. Some browsers keep it separately for each page when opened from a folder, and then each page asks once.

Compressed images (`.rvz`, `.ciso`, `.gcz`) need converting to a plain ISO first. Dolphin does that: right-click the game, then **Convert File**.

## The techniques

- **Normal powershield:** a full press of the shoulder button.
- **Z-powershield (ZPS):** hold A, then press Z and the shoulder button together.
- **ADT:** a light press of the trigger, then a full press exactly one frame later. ADT 49 means the trigger was at an analog value of 49 on the light press. Values go from 43 to 140.
- **Failed ZPS:** a ZPS try that missed the input, with A held but Z and the shoulder button 1 to 6 frames apart. The replay page lists these on their own.

## What it covers

**Simulator:** Falco's 47 short-hop laser heights against 25 characters (no Yoshi), standing, crouching, or dashing toward or away. Advanced options change the ADT value, shield health, distance from Falco, and when the dash starts.

**Replays:** lasers (Falco, Fox), fireballs, pills, Kirby's cutter, both Links' bombs, boomerangs and arrows, Samus's missiles, Charge Shot and bombs, turnips, Yoshi's eggs, ice blocks, Blizzard, Thunder Jolt before it lands, PK Fire and Game & Watch's sausage.

**Not covered:**

- Yoshi as the defender. For Ice Climbers, only Popo is checked.
- Sheik's needles, Shadow Ball, Thunder Jolt along the ground, Thunder, PK Thunder, Din's Fire, Bowser's flame, Toad, items other than turnips, and projectiles copied by Kirby.
- In the simulator: slopes, damaged defenders, and anything other than a short-hop laser.
- Doubles and other games that aren't one against one. The replay page leaves these out, because a shield may be meant for either opponent.
- Games where characters have other characters' moves, such as Build a Melee. The replay page leaves these out. Mods that only change how the game looks are fine.

## How accurate is it?

It follows the game's own rules: hurtboxes for each animation frame, pose blending, shield and reflect bubble sizes, hit order, phantom hits, tails and other swinging parts, Link's shield, and Nana. It was checked against the real game:

| Check | Result |
|---|---|
| Presses against Falco's lasers [logged in Dolphin](https://github.com/swizssbm/melee-powershield-windows) | 220,169 of 220,169 agree, 548 of them after a re-run because the first log stopped too early |
| Dashes started on random frames of Falco's jump | 2,208 of 2,209 agree; 11 more were not modeled |
| Normal and Z-powershield presses in 16,909 Slippi replays | 9,115 of 9,115 come out as they did in the match |
| ADT presses in the same replays | 3,577 of 3,577 |
| Presses in a separate set of tournament replays | 1,445 of 1,445 |
| Presses swapped to Z-powershield, then run in Slippi's own playback | 379 of 379 |
| Presses moved up to 5 frames or changed to ADT, run the same way | 266 of 269. One miss was a bug, since fixed. In the other two, the playback itself didn't follow the match |

The replay counts are from after fixing the misses that those same replays turned up, so they show that it fits them, not that it can't miss. It can still be wrong in situations nobody has tested. PK Fire, sausages, Blizzard, Samus's bombs and arrows have only a handful of real presses behind them. If the simulator can't reproduce a real press, the page says "can't say" instead of guessing.

The replay page also estimates how likely each shield press was a real powershield attempt, and counts it by that chance. Nobody can see what a player meant to do, so this is a judgment from the timing and what came before it. It counts the same way as [the real replays page](https://swizssbm.github.io/melee-powershield-data/matches.html): learned from about 11,900 presses against Falco's lasers in replays with player names, and from about 130,000 presses in ranked matches for everything else. It is weakest for Fox's lasers and boomerangs. ZPS tries always count in full, but the estimate learns nothing from them, because hardly anyone uses ZPS. A replay that is there twice counts once, even under another name.

Found a replay where it's wrong? Please open an issue and attach the replay.

## How it works

Plain JavaScript, with no build step and no dependencies.

| File | What it does |
|---|---|
| `js/disc.js` | reads character data out of a disc image |
| `js/setup.js` | the first-visit screen, and storing that data in the browser |
| `js/engine.js`, `js/sim.js` | skeletons, animation curves, pose blending, shield tilt, swinging parts |
| `js/trial.js` | one press against one laser |
| `js/slp.js` | the Slippi replay reader |
| `js/replay.js`, `js/shift.js` | the same press again with another technique or timing |
| `js/items.js` | every projectile other than Falco's laser |
| `js/heights.js`, `js/mods.js` | laser height and timing groups; spotting games with swapped moves |
| `js/shots.js`, `js/fits.js` | finds every short hop laser in a replay; what each of the 47 heights does to each character |
| `js/fallview.js` | when Falco fast falls, by laser height and timing |
| `js/rooms.js` | how many frames each technique gives you in a real moment |
| `js/matchview.js`, `js/shared.js`, `page.css` | the filters, numbers, charts and look that both replay pages share |
| `js/drift.js`, `js/coverage.js`, `js/fast.js` | Falco's jump with another timing or drift, and which of the 49 timings each press reflects |
| `js/catches.js`, `js/coverview.js` | the section that shows how many of his lasers one press would catch |
| `js/timings.js` | the 49 timings, and how often Falcos use each |
| `js/likely.js` | how likely each shield press was a real powershield attempt |
| `js/zip.js` | finds and unpacks the replays inside a `.zip` |
| `js/ui.js`, `js/replays.js` | the two pages |
| `data/common.js` | laser heights, and positions and timings measured in the game |

## Credits

- The [Melee decompilation project](https://github.com/doldecomp/melee), which made it possible to follow the game's rules exactly.
- [Project Slippi](https://github.com/project-slippi) for replays and playback.

This is a fan project. It isn't affiliated with or endorsed by Nintendo or HAL Laboratory, and it includes no game files.

## License

[MIT-0](LICENSE): use the code for anything, no credit needed. It covers this project's code, not Melee itself.
