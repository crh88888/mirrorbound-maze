# mirrorbound-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/crh88888/mirrorbound-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/crh88888/mirrorbound-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**MIRRORBOUND 《镜界双生》** — two twins, two mazes, one keyboard, and a mirror
between them.

The day twin walks the parchment maze on the left exactly as you press. The
night twin, lost in the indigo maze on the right, walks **mirrored**: press
→ and she steps ←. North and south agree; east and west never do. Every
keypress moves both twins at once, so every corridor you choose for one twin
is a corridor you also choose — backwards — for the other.

Collect every shard scattered in the dead ends, then bring **both twins onto
their gates in the same step**. The trick the game teaches you, level by
level: walls are your friends. Pin one twin against a wall and she stays
while her sister walks alone; release her at the right moment and the two
fall back into step. Six hand-seeded levels grow from an 11×9 first
reflection to a 19×13 homecoming, each timed, each counted in steps against
a par, each inking its map in as you walk — unexplored floor stays dim
blueprint, walked floor fills with warm ink, and the header meter shows how
much of the mirror you have charted. Undo (Z) forgives a crossed step,
restart (R) is instant, and the best full journey is remembered on your
machine. Soft plucked notes answer each step a fourth apart, day and night,
so your ears hear the mirror too.

## Play it

Open `game/index.html` in a desktop browser — it plays offline, no network,
no install. Arrow keys or WASD walk both twins; clicking aims the day twin
with the mouse under the same mirrored rule. `1`–`6` jump levels, `P`
pauses, `M` mutes.

## Run the entrypoint

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
with the vendored make.fun library in `vendor/` (copied from the kit
unchanged). Requires Node.js 22.18 or later.

## How it is built

Plain ES modules, no dependencies: `game/src/maze.js` carves the seeded twin
mazes and places gates and shards by breadth-first distance;
`game/src/main.js` holds the mirrored-step rule, undo, timer and scoring;
`game/src/render.js` paints parchment day, indigo night and the mirror spine
between them on one canvas; `game/src/audio.js` plucks its notes with
WebAudio. Everything — art, sound, names — is original to this entry.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
