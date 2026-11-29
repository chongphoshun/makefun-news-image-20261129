# The World in One Day — Sunday 29 November 2026

[![make.fun · news-image-20261129](https://make.fun/badge/news-image-20261129.svg)](https://make.fun/bounty/news-image-20261129?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)
[![rank](https://make.fun/badge/news-image-20261129/chongphoshun/makefun-news-image-20261129/rank.svg)](https://make.fun/bounty/news-image-20261129/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)
[![reward](https://make.fun/badge/news-image-20261129/chongphoshun/makefun-news-image-20261129/reward.svg)](https://make.fun/bounty/news-image-20261129?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261129)

Entry for [Sum up 29 November's world news in one image](https://make.fun/bounty/news-image-20261129) on [make.fun](https://make.fun/).

A newspaper front page drawn from scratch in Node 22 (standard library
only). 38 verified stories, 7 regions: 3 leads with drawn scenes, 12 main
stories, 23 briefs, a BY THE NUMBERS strip, a schematic world map with one
dot per story, and a DATE CHECK panel naming what was left out (events from
an earlier day) and what had not happened yet.

Every story happened or was first reported on 29 Nov 2026. Because the day
was 30 minutes old in UTC at build time, most stories are events happening
today (votes, finals, matches — framed as "today", never as results) plus
the overnight wires first reported 29 Nov.

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Writes `out/entry.png` (1024x1024, under 1 MiB). No network, no clock, no
randomness — two runs write byte-identical files.

## Checks

- `node main.ts` exits 0 from the entry folder and from `/tmp` (copy
  `main.ts`, `README.md`, `LICENSE` only).
- `verifyData()` throws on any defect: wrong story counts, a region with 0
  stories, duplicate heads, over-long heads/decks, or a DATE CHECK item
  appearing as a story.
- Every text block is registered in a claim table; any overlap throws
  instead of drawing.

## License

MIT — see LICENSE.
