# PR 30 round 3 proof

Head under test: the commit that adds this file.

## LCP at 1440

Throttled Lighthouse, desktop preset, screen 1440×900, five runs on `index.html`.

| Run | LCP (s) | CLS |
| --- | --- | --- |
| 1 | 1.350 | 0.001 |
| 2 | 1.368 | 0.001 |
| 3 | 1.343 | 0.001 |
| 4 | 1.348 | 0.001 |
| 5 | 1.370 | 0.001 |

Sorted: 1.343, 1.348, 1.350, 1.368, 1.370. Median **1.350s**.

Before this round the same lab measured 1.51s on `5fd0a3f`. Kit’s seven-run pair was 1.32s then 1.51s.

## CLS and the alert band

Playwright layout-shift score, long SafeTravel title, no recent input. The bar height equals `--st-slot`, and the header starts at that same pixel.

| Width | Scroll width | Bar px | Reserve px | Header top | CLS |
| --- | --- | --- | --- | --- | --- |
| 320 | 320 | 58 | 58 | 58 | 0 |
| 390 | 390 | 58 | 58 | 58 | 0 |
| 600 | 600 | 44 | 44 | 44 | 0 |
| 768 | 768 | 40 | 40 | 40 | 0 |
| 1024 | 1024 | 40 | 40 | 40 | 0.001 |
| 1440 | 1440 | 40 | 40 | 40 | 0.001 |

## Ad rotation

One tab, three reloads (`sli_ad_tick` 0, 1, 2). Every visible ad image matched the link’s advertiser (Flóra, 201 Hotel, Norðurflug, EvolveX360) at 390, 600, 768 and 1440, including `article-gilsi.html`.

Box sizes after rotation: 320×100 at 390 and 600, 728×90 at 768, 970×250 / 300×600 / 300×250 at 1440.

## Screenshots

- `docs/qa-round3/home-390-header.png`
- `docs/qa-round3/home-600-ads.png`
- `docs/qa-round3/home-1440-leaderboard.png`
- `docs/qa-round3/gilsi-390.png`
