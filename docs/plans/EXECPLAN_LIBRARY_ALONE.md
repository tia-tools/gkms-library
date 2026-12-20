# Publish the game's data and images from the library, beside what exists

This ExecPlan is a living document. The sections `Progress`, `Surprises & Discoveries`, `Decision Log`, and `Outcomes & Retrospective` must be kept up to date as work proceeds. It is maintained in accordance with `docs/PLANS.md` at the repository root.

The design session of 2026-11-10 settled decisions L1–L12. Its milestones were then written out from a full reading of gakumas-supportcards (issue #1), which added decisions L13–L27; those are the agent's, for the user's review when #1 merges. The two questions that were the user's are answered: job #6 (L20) and job #7 (L15–L17), both A. No code exists yet.

## Purpose / Big Picture

Three public web apps for players of 学園アイドルマスター (a mobile game) run under `tia.run`: gakumas-supportcards (a score table of support cards), gkms-hif-final-stats (a calculator for one scenario) and gkms-memomemo (a memo of owned memories). All three need the same things from the game: its card data and its images. Until now the first app has produced them for the other two as well, and each new need became a request to that app: a file shaped for one reader, a new kind of image. gkms-library ("the library") takes that job over as a neutral service.

After this plan, the library publishes, at its own public address, complete data files generated from the game's tables and the images of everything those files name, updated twice a day with no person involved. Nothing reads it yet: gakumas-supportcards keeps publishing exactly as it does, and a check compares the two, which proves the move loses nothing. Moving each app over is later work, one app at a time (L6).

To see it working at the end: open `https://gkms-library.tia.run/data/latest.v1.json` and follow the path it gives for `support-cards` to a release of the support card data; open `https://gkms-library.tia.run/img/w192/img_general_csprt-3-0110_full.webp`, the art of a card that release names; run `bun run compare --site https://gkms-library.tia.run` and see it report no unexpected difference from what gakumas-supportcards publishes.

## Progress

Each milestone is one issue and one branch, merged through a pull request into `develop`.

- [x] (2026-11-09 22:45Z) Design session (`/grill-me`): twelve decisions, recorded below as L1–L12 and in `docs/adr/0001`–`0005`; the repository scaffolded from project-template; this draft written.
- [x] (2026-11-09 23:27Z) Milestones written out from a full reading of gakumas-supportcards at commit `f8be2dd` (its generator, published formats, image pipeline, update workflow and Worker), of what the two other apps load from it, and of the game's tables and the live published files (#1). Decisions L13–L27 added; issues #2–#5 filed, one per milestone; job #6 filed for the one open question.
- [x] (2026-11-09 23:39Z) The user answered job #6 with A (plain skill card icons are published) and job #7 with A (version 1 reads the effects of support cards only); L20 is settled, and ADR 0001 has an addendum on the reading's scope.
- [x] (2026-11-09 23:57Z) Milestone 0 (#2), second question: the schema library is Valibot (L28), chosen by the trial in `prototypes/schema/`; its numbers are in Artifacts and Notes and ADR 0005's addendum.
- [x] (2026-11-10 00:24Z) Milestone 0 (#2), first question: the user answered job #10 with A; the buckets `gkms-library` and `gkms-library-masters` exist, `gkms-library.tia.run` is connected with the CORS policy in `infra/cors.json`, and the address was measured: no Worker request, and a cache hit is no Class B operation (Surprises & Discoveries; ADR 0003's addendum). The Cache Rule for JSON was not added (L29).
- [x] (2026-11-10 07:56Z) Milestone 0 (#2): the probe objects and `prototypes/` deleted; Milestone 0 is complete once its pull request merges.
- [x] (2026-11-11 23:01Z) Milestone 1 (#3): `bun run generate` writes the four data files as releases with the pointer and the format files into `out/site/`; `bun run compare --site out/site` reports no unexpected difference from gakumas-supportcards' live files; 125 tests, the type check and the lint pass, and each new rule's test was seen to fail with the rule broken (37 mutations, all caught). Complete once its pull request merges.
- [x] (2026-11-12 21:04Z) Milestone 2 (#4): all 2,928 images the data names are extracted (none failed, none missing from the game) and uploaded, each master to `gkms-library-masters` and each public copy to `gkms-library`; a second plan finds nothing to upload; a master's name answers 404 at the public address; `bun run sync-masters` brought the 13 face masters and nothing on a second run. 55 Python tests pass, 28 mutations all caught. Complete once its pull request merges.
- [x] (2026-11-13 02:35Z) Milestone 3 (#5), built: `bun run publish`, `bun run daily`, `compare --images`, `.github/workflows/update.yml` and the README. 168 tests, the type check and the lint pass; 26 mutations all caught; `bun run daily --dry-run` runs every step against the live address and would upload ten files.
- [x] (2026-11-13 17:52Z) The user answered job #17 with A, and the data was published for the first time, by `bun run daily` on the owner's machine: five format files, four releases and the pointer, read back and checked. The five format files are now frozen, their hashes pinned by `formats/pinned.test.ts`. A second run found nothing to do; `bun run compare --site https://gkms-library.tia.run --images` reports no unexpected difference.
- [x] (2026-11-13 19:58Z) The user set the two secrets (job #18) and merged this milestone's pull request (#20) and the release of `develop` into `main` (#21). The first run on GitHub, started by hand (run 43496774597), succeeded in two and a half minutes: every format unchanged, all 2,928 images already served, nothing to upload, the comparison clean, and the notify job posted "Library update: nothing new" through nudge.
- [x] (2026-11-16 11:20Z) The first scheduled run with something to upload (run 43846565276, 10:11Z) failed at "upload images": new releases of all four formats and 153 new images were built, but every put to `gkms-library-masters` was refused (403, Cloudflare code 10000), so nothing was uploaded and the pointer still names the last good releases. The token as L27 specified it cannot upload through Wrangler (Surprises & Discoveries). The user answered job #25 with C (L37): the token gets account-wide storage write now (job #24), and #26 narrows it back to the two buckets. #22 adds a weekly expiry check and #23 the race between parallel Wrangler installs.
- [x] (2026-11-16 11:29Z) With the token's account-wide storage write added by the user, a run started by hand (run 43857411880) published: 153 images uploaded (each master, then its public copy), new releases of all four formats (idols 14, items 1,115, skill cards 1,829, support cards 215), the pointer last, read back and checked; the comparison found no unexpected difference. No put was refused. Seven first attempts failed on the parallel Wrangler installs (#23) and succeeded on their first retry. This proves the token.
- [ ] Milestone 3 (#5), remaining: two consecutive scheduled runs that succeed, with the Monday message; close-out.

## Surprises & Discoveries

- Observation: the skill card file gakumas-supportcards publishes is not a description of the game's skill cards but gkms-memomemo's card pool: its builder keeps only released cards "that can be a produce memory", leaving out P-idol unique cards, support-card event cards, starter cards (but one), trouble cards and Legend cards, and carries only the H.I.F. scenario's memory abilities.
  Evidence: the header comment of gakumas-supportcards' `scripts/lib/build-skillcards.ts`, citing gkms-memomemo's decisions D8, D37 and D38 (read 2026-11-10).

- Observation: the published support card file holds no scores, but it is not pure game fact either: it carries the reading of each effect (`ClassifiedEffect`, `ParsedTrigger`), typed in the scoring engine's `src/engine/types.ts`, and a `held` list of cards the score table hides, for an unreadable effect or for lacking a number in some route profile, which is a scoring matter.
  Evidence: gakumas-supportcards' `data/card-data-file.ts` (format 2, with format 1 still written beside it for gkms-hif-final-stats).

- Observation: gakumas-supportcards' unattended run never fetches an idol's face, and its upload never sends one: faces were added there as local masters only, for gkms-memomemo, the day before this plan. That request is what set this design off.
  Evidence: gakumas-supportcards pull request #83; `extract.py --only-missing` keeps only files of cards in its data.

- Observation: Cloudflare's documentation confirms most of what serving from a public bucket rests on and leaves two points unstated. Confirmed: R2's free tier (10 GB-month, 1 million Class A, 10 million Class B operations a month; GetObject is Class B; no egress charge); "Only requests that hit a Worker will count against your limits and your bill"; a custom domain can use Cloudflare's cache, which caches by file extension, WebP by default and JSON not, and respects the stored Cache-Control; a bucket CORS policy makes the custom domain answer cross-origin requests. Not stated: that a request to a bucket's custom domain runs no Worker, and whether a cache hit counts as a Class B operation.
  Evidence: the R2 pricing, public buckets and CORS pages, the Workers pricing and limits pages, and the default cache behavior page, read 2026-11-10.

- Observation: a request to the bucket's own address runs no Worker, and one that Cloudflare's cache answers is not a Class B operation. These were the two points the documentation left unstated.
  Evidence: on 2026-11-10 between 00:10:49Z and 00:12:50Z, 500 fetches of a WebP and 500 of a JSON file at `gkms-library.tia.run/probe/`: every WebP answered `cf-cache-status: HIT`, every JSON `DYNAMIC`. Read through Cloudflare's analytics at 00:23Z, the account's Workers had counted 37 requests in the hour, all on the existing apps (35 gakumas-supportcards, 1 gkms-memomemo, 1 tia-run-dist) and none new; the bucket had counted 559 GetObject in all: the 500 JSON fetches and some 60 others, not all of which the session's own log accounts for, against about 1,060 had the cache hits counted. A second, cleaner run settled it: with the bucket's GetObject count read as 646 at 07:58:57Z, one image primed (one `MISS`), then fetched 1,000 times between 07:58:59Z and 08:00:07Z, all `HIT`, the count read 13 minutes later was 647, and HeadObject stayed at 2.

- Observation: JSON at the address is not cached by Cloudflare (`cf-cache-status: DYNAMIC`), as documented, so each fetch of a data file by a browser that does not hold it is one Class B operation. The stored Cache-Control reaches the browser unchanged (`public, max-age=300` on the probe).
  Evidence: the same run; `curl -sI https://gkms-library.tia.run/probe/a.json`. Consequence: L29.

- Observation: the address answers a missing file with 404 and `cache-control: max-age=14400`, and Cloudflare's cache remembers that 404 for three minutes: a file uploaded at 00:13:01Z still answered 404 (`HIT`) until 00:15:33Z and 200 at 00:16:03Z. A request with any query string added (`?x=1`) got 200 at once. A deleted file likewise keeps answering from the cache under its plain name.
  Evidence: `HEAD` every 30 seconds on `probe/b.webp` after its upload. Consequences: the run asks what is stored with a query string unique to the run (L21); and a browser that asked for an image before it was uploaded may remember the miss for up to four hours, which each app's move (L6, steps 2–4) should know, since L23 lets the data name an image the game does not offer yet.

- Observation: the bucket's CORS policy puts `access-control-allow-origin: *` on every answer, so a page on another origin can read the files. The address returned 403 for about forty seconds after the domain was connected, while its certificate was issued.
  Evidence: `curl -sI -H "Origin: https://gkms-memomemo.tia.run" https://gkms-library.tia.run/probe/a.json`; checked at the level of headers, not in a browser.

- Observation: the Wrangler login on the owner's machine can read the account's Workers and R2 counts through Cloudflare's GraphQL analytics, but cannot read or write the zone's Cache Rules (403).
  Evidence: queries of `workersInvocationsAdaptive` and `r2OperationsAdaptiveGroups` answered; `GET zones/<zone>/rulesets` answered 403, 2026-11-10.

- Observation: the reading of a trigger carries one site's vocabulary. A trigger restricted to one scenario ends in `for_<token>` (`for_hif`, `for_hif_memory`, `for_hajime_legend`, `for_hajime_legend_ssr`, `for_nia_master`), and gakumas-supportcards' parser replaces the token with its own scenario id (`hif`, `hajime-legend`), treating a token missing from its table as unreadable so that no score silently counts 0.
  Evidence: `SCENARIO_TOKENS` and `readScenario` in gakumas-supportcards' `scripts/lib/parse-trigger.ts`. Consequence: L15.

- Observation: the game's tables are far larger than what is published today. `ProduceCard` has 1,817 rows for 476 card ids at upgrade levels 0 to 3 (the published pool is 361 rows at levels 0 and 1); its `searchTag` is empty, `starter` or `idol-unique`; 236 rows name an origin support card and 676 an origin idol card. `MemoryAbility` has 585 rows, 115 of them of the H.I.F. scenario group `produce_group-003`, 288 of `produce_group-001`, 108 of `produce_group-002` and 74 of no group. `ProduceItem` has 1,075 rows sharing 521 icons, of which support cards grant 56. Every row of all three is released today. The step labels of every customization, at every level, can be built with the existing rule (2,661 labels, no error).
  Evidence: a probe over the tables cached in gakumas-supportcards on 2026-11-07 (`.cache/gakumasu-diff`), and the live files on 2026-11-10: `cards.v2.json` 1,587,399 bytes with 212 cards and 0 held, `skillcards.v1.json` 192,178 bytes with 13 idols, 361 cards and 115 H.I.F. abilities.

- Observation: the table counts first written into this plan were partly four weeks stale. The copy of the tables cached in gakumas-supportcards was of two ages: the skill card tables fetched on 2026-11-08, the support card and item tables on 2026-09-20. Generating from that copy stopped at once (`MemoryAbility …-106-001: missing ProduceSkill`), since an H.I.F. ability from November named a skill September's table did not have. Fetched fresh on 2026-11-10, the tables hold 212 support cards (not 204), 1,104 items (not 1,075) and 25 characters (not 24); the skill card counts were right.
  Evidence: the file dates in gakumas-supportcards' `.cache/gakumasu-diff/`; `bun run generate` on freshly fetched tables (Concrete Steps). Consequence: the unattended run always starts with no cache, as a runner does; a person generating locally deletes `.cache/` first when the numbers matter.

- Observation: no support card's trigger carries a scenario restriction today, so the comparison's mapping of scenario tokens (L15) is exercised by its tests only, not by real data.
  Evidence: no `"scenario"` key in the generated `support-cards` release nor in gakumas-supportcards' live `cards.v2.json`, 2026-11-11.

- Observation: a format's check returns its value with the keys in the schema's order, not the order they were written in, so two equal cards can differ as text. The files are therefore written from the builders' own values and only checked by the format, and the comparison compares values with their keys sorted.
  Evidence: `canonical` in `src/compare/compare.ts` and its test; Valibot 1.5.0.

- Observation: the first upload was far quicker than feared. 2,928 images, two puts each through `bunx wrangler`, eight images at a time: the first 50 took 58 seconds and the remaining 2,878 took 1,178 seconds, under twenty minutes in all. Asking the address about all 2,928 took about 26 seconds. Some puts failed once and went through on the retry after 5 seconds, as gakumas-supportcards had seen.
  Evidence: `uv run upload.py`, 2026-11-13: `uploaded 2878 of 2878 (1178 s)`; `put … failed (exit 1); trying again in 5 s` lines in its output, and exit 0.

- Observation: every image the data names is offered by the game today: of 2,928, none was missing from the manifest (`205100:0085`) and none failed to decode, the `sup` and `acc` skill card icons included. The masters are 375 MB, the public copies 13 MB.
  Evidence: `uv run extract.py --all`: `converted 2899 of 2899` after a sample of 29; `out/images-summary.json`.

- Observation: a scheduled run on this account starts hours after its time. gakumas-supportcards' runs, set for 11:30 and 20:30 Japan time, started between 18:40 and 19:10 and between 03:45 and 04:05 Japan time on 2026-11-10 to 11-12, six and a half to seven and a half hours late, every one succeeding. Those times also show that the `timezone` key of a schedule is accepted and applied: read as UTC, the same crons would have had to start an hour and a half early.
  Evidence: `gh run list -R tia-tools/gakumas-supportcards --workflow update-data.yml`: `schedule 2026-11-12T10:00:15Z`, `2026-11-12T19:01:48Z`, and four more like them. Consequence: L25's "twenty minutes after gakumas-supportcards' runs" is a nominal order, not a guarantee; the comparison does not depend on it, since a support card only the library has is expected (L26).

- Observation: the icons of the skill cards left out of today's pool have names the image pipeline does not recognise. Its pattern accepts the kinds `act`, `men` and `ido`; the complete table also has `sup` (236 rows, the cards support cards' events give) and `acc` (1 row).
  Evidence: `SKILLCARD_OBJECT_NAME` in gakumas-supportcards' `scripts/images/thumbnail.py`, against the `assetId` values of `ProduceCard`. Consequence: Milestone 2 widens the pattern, and stops when the data names an image no pattern matches.

- Observation: no app reads the plain skill card icons (`w112/`) or the sprite sheets (`sheet112/`) gakumas-supportcards publishes. gkms-memomemo loads only its own game-style sheets (`gkms-memomemo/sheet112/` in the shared bucket) and builds them from the masters on its owner's machine; gkms-hif-final-stats loads card art (`w192/`) and item icons (`w48/`) only.
  Evidence: `infra/worker/img.ts` of both apps (read 2026-11-10). Consequence: L19, L20 and job #6.

- Observation: gakumas-supportcards treats images as best effort because the game can list a card in its tables before its art is downloadable, and because a game engine update can break decoding; either would otherwise have stopped its data.
  Evidence: the comments of its `update-data.yml` and its issue #84. Consequence: L23.

- Observation: Wrangler (4.159.0) can put, get and delete an R2 object, connect a custom domain to a bucket (`r2 bucket domain add <bucket> --domain … --zone-id …`) and set a bucket's CORS policy from a JSON file (`r2 bucket cors set <bucket> --file …`), but it cannot list a bucket's objects.
  Evidence: `bunx wrangler r2 object --help` and `r2 bucket --help`, run 2026-11-10. Consequence: L21.

- Observation: GitHub runs a scheduled workflow only from the repository's default branch, which here is `develop` so that a pull request's `Closes #N` closes its issue; and it disables schedules in a public repository after 60 days without activity. gakumas-supportcards avoids both because its default branch is production and its run commits data; the library's run commits nothing.
  Evidence: the comments of gakumas-supportcards' `update-data.yml` and its ADR 0008; `CLAUDE.md` § Tasks here. Consequence: L25.

- Observation: a Cloudflare token holding only the object-level permissions "Workers R2 Storage Bucket Item Write" and "… Item Read" on named buckets cannot upload through Wrangler. `wrangler r2 object put` calls Cloudflare's main API (`api.cloudflare.com/…/r2/buckets/<bucket>/objects/<key>`), which refuses such a token with 403 and `{"code":10000,"message":"Authentication error"}`, even though Wrangler accepts the token and names the right account. Object-level tokens work only through R2's S3-compatible API, which signs requests with an access key id and secret. gakumas-supportcards' token never hit this because it holds the account-wide "Workers R2 Storage" permission; the library's first publication used the owner's Wrangler login.
  Evidence: run 43846565276 (2026-11-16), 36 puts to `gkms-library-masters`, all refused that way; the token's permission policy as the user showed it; Cloudflare's R2 troubleshooting page § Object-level API tokens fail against the REST API (read 2026-11-16); cloudflare/workers-sdk#9235, closed as intended behaviour. Consequence: L37.

- Observation: the address sometimes leaves one of a run's HEADs unanswered, and before #35 that one HEAD stopped the whole run at "upload images" even with nothing to upload: once a connection closed without a response, once a 429 Too Many Requests. Each run sends about 6,000 HEADs (3,091 images, asked by `extract.py` and again by `upload.py`), 16 at a time; 2 of the 10 scheduled runs from 2026-11-24 to 2026-11-28 failed this way.
  Evidence: runs 45492372070 (2026-11-24, `http.client.RemoteDisconnected`) and 46137381036 (2026-11-28, `HTTP Error 429`), both raised from `images/stored.py`. Consequence: `stored.py` asks such a question again after 5 and then 20 seconds, stretched to a `Retry-After` of at most 60, before raising (#35); L21's rule that only 200 and 404 are answers stands, and any other status still raises at once.

- Observation: a Bun script that writes a large output to stdout and then calls `process.exit()` loses the end of it when stdout is a pipe. A 330,000-byte write followed at once by `process.exit(0)` arrived as 82,176 to 139,264 bytes over five runs, with exit 0; awaiting the write's callback before exiting delivered all of it every time. A listing of the public bucket is about 3,091 keys, in that range.
  Evidence: two scratch scripts read by Python's `subprocess.run(stdout=PIPE)`, run 2026-12-01 with Bun 1.4.3; first reproduced by the Codex review of #40's branch. Consequence: `src/r2-object.ts list` awaits its write and prints the keys as JSON with their count, and `images/r2.py` refuses an output that is not whole (L39).

- Observation: in mid-December 2026 the game gave every support card's event card (60 of them) the search tag `support-unique`, which had been empty before. `buildSkillCards` stops on a tag it does not know, so from then on no run published anything; the fix is read as the format's "none", neither a starter nor a P-idol's card (#46). The runs had been marked failed since 2026-11-27 for another reason, the comparison's difference that #34 settles, which is on `develop` and not yet on `main`; those runs still published.
  Evidence: `p_card-00-sup-2_025 level 0: unknown search tag "support-unique"` in the logs of the runs from 2026-12-15 on, reproduced from a fresh copy of the tables on 2026-12-19.

- Observation: a skill card's text alone does not say what a higher level changes. Of the cards a deck may hold twice, 145 rows at level 2 or 3 have the same text as level 1 and differ only in stamina (愛嬌 costs 4, 3 and 2 at `+`, `++` and `+++`). The stamina paid past 元気 is always the text's first line (228 rows of 228), the other stamina never.
  Evidence: counted over the 1,873 rows of `ProduceCard` fetched on 2026-12-19.

- Observation: the game marks in a skill card's text what a customization can change. Each number and empty place has a kind (`ExamDescriptionType_CustomizeEffectValue1`, `…EffectAdd`), each piece names the effect, condition or 成長 it comes from, and `ProduceExamEffect` has the finished line of an effect a customization adds or swaps in (`customizeProduceDescriptions`). So a customized text can be written without composing any words.
  Evidence: all 747 rows that can be customized, with all 7,995 combinations, are written with no exception on the tables of 2026-12-19 (#50).

- Observation: in December 2026 the game added a sixth kind of skill card icon, `ref`: ten cards and their upgrades (表現力α, 判断力α, 応用力α, 適応力α, 完成度α, 習熟度α and four more, 20 rows), tied to the new `card_custom-refine` customizations. The data side read them without a change, but `images/renditions.py` stops on a skill card icon of a kind it does not name, so the first run after the release of 2026-12-20 stopped at "extract images" with nothing uploaded or published. `ref` is now a named kind (#55). The live probe of #45 had not seen it because it read the published data, which did not name these cards yet; only a run that generates first does.
  Evidence: `img_general_skillcard_ref-1_096.webp is not the name of a skillcard image` in run 50580644190 (2026-12-20 04:25Z, by hand). In the `ProduceCard` table of that day, the icon kinds are `act` 439, `men` 432, `ido` 741, `sup` 240, `acc` 1 and `ref` 20 rows; with `ref` named, the image side reads that day's generated data as 3,140 images, 10 of them `ref`.

## Decision Log

The decisions are numbered L1, L2, … Decisions that outlive this plan are also ADRs under `docs/adr/`; the ADR is the durable record.

- Decision: L1 — the library owns the game's images and the published data files (support cards, skill cards, items, the idol list); apps only read. It does not mirror the raw public tables: gakumas-hajime-lesson and gkms-contest-ai keep reading those themselves.
  Rationale: which images are published follows from the data, and both come out of one daily run; the two projects reading raw tables have no problem today. ADR 0001.
  Date/Author: 2026-11-10, user.

- Decision: L2 — inside the card data, the library publishes the game's facts plus the structured reading of effects (kind, trigger) and names the effects it could not read. The `held` list, scores and scenarios stay in gakumas-supportcards, which derives `held` from the unread effects plus its own scoring gaps.
  Rationale: two apps share the effect reading, and it is where a game update breaks first; `held` mixes in a scoring concept. ADR 0001.
  Date/Author: 2026-11-10, user.

- Decision: L3 — files are served from a public R2 bucket's own address (`gkms-library.tia.run`), with no Worker; apps load data and images directly.
  Rationale: such requests do not count toward the Workers Free daily limit, so single images cost nothing and no sheets are needed. Checked against Cloudflare's documentation at the user's request; two points remained to measure, and Milestone 0 measured both as hoped (Surprises & Discoveries; ADR 0003's addendum). ADR 0003.
  Date/Author: 2026-11-10, user.

- Decision: L4 — only images of things named in the published data are published, at display sizes; lossless masters are private, in a second bucket.
  Rationale: nothing unreleased leaks, and a new idol's face follows from the idol list being data, with no app asking. ADR 0002.
  Date/Author: 2026-11-10, user.

- Decision: L5 — each data update is an immutable release, with a `latest` pointer. Live apps follow `latest`; gakumas-supportcards fetches the newest release in its own job, runs its gates, and commits it only if they pass.
  Rationale: the score check stays where the scoring lives, and releases give every app something to roll back to. ADR 0004.
  Date/Author: 2026-11-10, user.

- Decision: L6 — migration is side by side, one reader at a time: (1) the library alone publishes at its new address, with a check comparing its output with gakumas-supportcards' published files (this plan); (2) gkms-memomemo moves (faces, the idol list, its own card pool rule; its parked issue #103 is settled there, and its ADR 0005 superseded); (3) gkms-hif-final-stats; (4) gakumas-supportcards last (its generator and extractor leave; its job becomes fetch a release, gate, commit); (5) the old paths are removed once logs show no reader.
  Rationale: three live sites, and installed copies on players' phones, keep working throughout; each step is a small release. Taking over the old addresses instead would keep the per-Worker serving L3 leaves behind.
  Date/Author: 2026-11-10, user.

- Decision: L7 — each format is one schema-as-code TypeScript file, both the types and the check, never changed once published, copied verbatim by each app with a pinned-hash test; the library checks every release against it. Terms: a format is the shape of a file; a release is one update's content in a format.
  Rationale: it is the only option that removes the apps' hand-written readers, where a perfect copy of the types can still be checked wrongly; the never-changes rule removes the dangerous drift, a shape changed without a new number. The schema library is Valibot, chosen in Milestone 0 (L28). ADR 0005.
  Date/Author: 2026-11-10, user.

- Decision: L8 — the data is complete and neutral: every released skill card with the facts an app needs to filter (its kind; every scenario's memory abilities), not one app's pool. gkms-memomemo takes over its pool rule in migration step 2.
  Rationale: the library describes the game; an app's rules live in the app. ADR 0001.
  Date/Author: 2026-11-10, user.

- Decision: L9 — an app that builds its own images from game art reads the private masters through one sync command of the library, with the person's own Cloudflare login; its products stay in its own storage.
  Rationale: the public bucket holds only what the library publishes; quality is kept; a read-only CI token is a later option. ADR 0002.
  Date/Author: 2026-11-10, user.

- Decision: L10 — the repository is created now, from project-template, with a task board.
  Rationale: the decisions need a durable home, and step 1 touches no live site.
  Date/Author: 2026-11-10, user.

- Decision: L11 — the name is `gkms-library`; in prose, "the library".
  Rationale: it holds data and images alike, is tied to no app, and its name is its public address.
  Date/Author: 2026-11-10, user.

- Decision: L12 — the repository is `tia-tools/gkms-library`, public.
  Rationale: its three readers are public under the same organization; the extraction code is already public in gakumas-supportcards; GitHub's branch protection is enforced on public repositories only on the free plans.
  Date/Author: 2026-11-10, user.

- Decision: L13 — the toolchain is the one gakumas-supportcards runs: Bun 1.3.5 with TypeScript 7, `js-yaml` and Oxlint for the data, and Python 3.11 or 3.12 with uv, Pillow and UnityPy for the images. The code is copied from that repository at commit `f8be2dd` and adapted, not rewritten; its tests come with it.
  Rationale: the code works and is tested, the plan's promise is that nothing is lost, and the same person maintains both.
  Date/Author: 2026-11-10, agent, from the reading for #1.

- Decision: L14 — the library publishes four data formats, each at version 1: `idols`, `support-cards`, `skill-cards` and `items`; and a fifth small format, `latest`, for the pointer. The idol list is a file of its own, not a part of the skill card file as today.
  Rationale: ADR 0001 names these four; the idols are named by two other things (a skill card's per-idol art, a face), and an app wanting only the list should not download every skill card.
  Date/Author: 2026-11-10, agent.

- Decision: L15 — `support-cards` version 1 carries what `cards.v2.json` carries (level limits, every card with its breakpoints, effects, triggers and granted items) without `held`, and with `unread`: one entry per effect the library could not read, naming the card and the reason. A trigger restricted to one scenario carries the game's own token (`hif_memory`), not a site's scenario id, and any final `for_<word>` is read as such a restriction. The reading stays what it is today: the effects that raise Vocal, Dance or Visual, the own-event bonus, the SP-rate mark and the granted items with their P-drinks. An effect type that is neither one of those nor on the audited list of types known to raise no parameter is unread. `unread` has one entry per card and distinct reason, sorted by card id and then reason; the reason is the sentence gakumas-supportcards' builder writes today, which names the skill, event or item and the effect type or trigger piece. This narrows ADR 0001's "a structured reading of each effect" to the effects read today, which the user accepted (job #7, A; ADR 0001's addendum of 2026-11-10).
  Rationale: which scenario a token belongs to, and refusing to count an unknown one as 0, are scoring rules (L2); gakumas-supportcards applies them when it moves over. Widening the reading to other kinds of effect is a new format when an app needs it, not part of moving the job.
  Date/Author: 2026-11-10, agent.

- Decision: L16 — `skill-cards` version 1 lists every released `ProduceCard` row at every upgrade level, with what today's file carries for each (name, plan, rarity, type, order, guide labels, art, customization) and the facts gkms-memomemo's pool rule needs: the type now includes `trouble`, and `origin` gives the search tag (`none`, `starter` or `idolUnique`) and the origin support card and idol card ids. It lists every `MemoryAbility` row, by id, with its scenario groups (`produceGroupIds` as they are). For a row whose groups include `produce_group-003` (H.I.F.), `card` is the card its skill names, found by today's rule, and a row that breaks the rule stops the run; such a row whose card is not released yet is left out, as today. No other row's skill is read, and it has no `card`. Skill card effects are not read (job #7, A). An unknown enum value still stops the run.
  Rationale: ADR 0001 says every released entry; the comparison check (Milestone 1) then proves today's pool is a subset that can be cut out again with those facts.
  Date/Author: 2026-11-10, agent.

- Decision: L17 — `items` version 1 lists every released `ProduceItem` row with plain facts (id, name, icon, rarity, plan, the limit on how often it fires, the origin support card and idol card ids) and no reading of its effects (job #7, A). The reading of the items support cards grant stays inside `support-cards`, where it is today.
  Rationale: ADR 0001 names items as a data file and says complete; the existing reader handles only the two item effect types support cards' items use, and no app reads other items' effects.
  Date/Author: 2026-11-10, agent.

- Decision: L18 — a release is named `<UTC time as YYYYMMDDTHHMM>Z-<first 8 hex digits of its SHA-256>.json` and stored at `data/<format>/v<N>/`. The pointer `data/latest.v1.json` names, for each format and version, its newest release with its full SHA-256. A run whose content for a format hashes the same as the release the pointer names writes no release for it; the pointer is rewritten only when it would differ. Releases, format files and images are stored `public, max-age=31536000, immutable`; the pointer `public, max-age=300`.
  Rationale: the time makes a listing readable in order and the hash makes the name say what the file holds; skipping unchanged content keeps two runs a day from filling the bucket; five minutes lets a browser keep the pointer between page loads while an update still reaches apps quickly; Cloudflare's own cache does not hold JSON at this address without a Cache Rule, which this plan does not add (L29), so every fetch a browser's cache does not answer reaches the bucket. R2 returns the Cache-Control stored with an object on every download, so it must match how the object may change: the pointer is the one object rewritten under its name, hence the one short-lived value.
  Date/Author: 2026-11-10, agent.

- Decision: L19 — public images keep today's sizes, prefixes and file names: card art 192 × 108 at `img/w192/img_general_<assetId>_full.webp`, item icons 48 × 48 at `img/w48/<assetId>.webp`, and at `img/w112/`, 112 × 112 with transparency, each idol's face (`img_sd_<idol id>_face-00.webp`) and each skill card's icon (job #6, A). Faces are published for the idols the idol list names, the 13 playable ones. A further size is a new prefix, never a rename.
  Rationale: gkms-hif-final-stats already shows the first two at these sizes, so its move changes a host name only; 112 is twice a 56-pixel cell, as chosen for skill card icons before; sizes are additive, so starting from the proven ones costs nothing later.
  Date/Author: 2026-11-10, agent.

- Decision: L20 — the library builds no sprite sheets, and it publishes plain skill card icons at `img/w112/` like every other image (about 2,200 files, 15 MB), although no app reads them today.
  Rationale: sheets existed only for the Workers request limit (ADR 0003). ADR 0002's rule is that publication follows the data and no app asks, and a public copy lets the run ask the address what is stored (L21). The alternative, skill card art as private masters only, would have needed a list of stored masters kept in the private bucket.
  Date/Author: 2026-11-10, user (job #6, A), on the agent's recommendation.

- Decision: L21 — what is already stored is asked of the public address, one `HEAD` per file the data names, several at a time, each with a query string unique to the run so that Cloudflare's three-minute memory of a 404 is never read (measured in Milestone 0); only 200 and 404 are answers. A master is uploaded before its public copy, so a public copy that answers 200 implies a stored master.
  Rationale: this is how gakumas-supportcards plans its uploads, it needs no credentials, and Wrangler cannot list a bucket. About 2,900 requests a run are 175,000 Class B operations a month of the 10 million free. Each such request reaches the bucket and is one Class B operation, as counted here.
  Date/Author: 2026-11-10, agent.

- Decision: L22 — a run does everything that can fail before its first write, then writes in one order: each image's master, then its public copy; the format files; the releases; the pointer last. A step that fails stops the run, and the pointer still names the last good releases. "Publishes nothing" therefore means the pointer does not move: images, format files and releases a stopped run already uploaded stay in the bucket, reachable by name but named by nothing an app follows, and the next good run reuses them.
  Rationale: the session's two wishes, images before the data that names them and a failed run publishing nothing, with the pointer as the one thing an app follows (L5).
  Date/Author: 2026-11-10, agent, settling two points the session left to the plan.

- Decision: L23 — an image the data names that the game offers must be stored before the data is published; if its download, decoding or upload fails, the run stops and publishes nothing. An image the game does not offer yet is reported in the run's summary and does not stop the run.
  Rationale: an app should be able to trust that a named image loads, but the game can list a card before its art (Surprises & Discoveries), and data held back for that would be stale in every app for days. A decoding failure is the library's to fix, and every run reports it until it is.
  Date/Author: 2026-11-10, agent.

- Decision: L24 — a run stops when a format would list fewer entries than the release the pointer names, unless started by hand with `allow-fewer`. The entries counted are the pointer's `entries` for that format: idols, support cards, skill card rows (each id and upgrade level), items.
  Rationale: gakumas-supportcards' guard against a broken dump, moved from its committed file to the previous release.
  Date/Author: 2026-11-10, agent.

- Decision: L25 — the run is scheduled at 11:50 and 20:50 Japan time, from a workflow file on `develop` (the default branch) that checks out `main` and runs one command, `bun run daily`. A Monday morning message says the schedule is alive even when nothing changed. Reports go through nudge.
  Rationale: `main` is what is released (Git-flow), and keeping the workflow to one command leaves almost nothing that can differ between the two branches; twenty minutes after gakumas-supportcards' runs (11:30 and 20:30) lets the comparison see its deploy; the run commits nothing, so the weekly message is what makes a schedule GitHub disabled visible.
  Date/Author: 2026-11-10, agent, settling two points the session left to the plan.

- Decision: L26 — the comparison check runs after publication and never holds it back; an unexpected difference fails the run's report, for a person to read. Expected differences are named in the check, each with its count: more skill cards and abilities, no `held`, the scenario tokens, and support cards only the library has, which is what gakumas-supportcards being an update behind looks like.
  Rationale: nothing reads the library during this plan, so publishing a difference harms no one, and gakumas-supportcards can lag for a reason of its own (a gate that refused an update).
  Date/Author: 2026-11-10, agent.

- Decision: L27 — the buckets are `gkms-library` (public, on the custom domain) and `gkms-library-masters` (private). The unattended run uses a Cloudflare API token limited to R2 on those two buckets, stored as the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Creating the buckets, the domain and the token are the user's actions, asked for as jobs on the board.
  Rationale: the library's token should not be able to deploy another app's Worker or write the shared bucket; changes on the user's Cloudflare account are confirmed first.
  Date/Author: 2026-11-10, agent.

- Decision: L28 — the formats are written with Valibot (1.5.0 at the trial; MIT, no dependencies).
  Rationale: by Milestone 0's rule, the smallest candidate whose message names the place of the bad value and that passes the other points. A minimal page that fetches and checks the idol list grew by 1,716 bytes gzipped with Valibot, 5,671 with Zod's small build and 46,254 with ArkType. Valibot's message for a number where a name belongs was `idols.2.name: Invalid type: Expected string but received 3`; Zod's small build ships no message texts and said `idols.2.name: Invalid input`; ArkType's was as clear as Valibot's at twenty-seven times the size. All three could hold the rule "each idol id once" inside the schema and type-checked under TypeScript 7.0.2 with this repository's strict settings. Each app copying a format file needs Valibot at major version 1. ADR 0005, addendum of 2026-11-10.
  Date/Author: 2026-11-10, agent, by the criteria the plan set.

- Decision: L29 — no Cache Rule is added for the address's JSON in this plan. Data files reach the bucket on every fetch a browser's own cache does not answer.
  Rationale: Milestone 0 was to measure with and without the rule, and ADR 0003 expected one. The rule can only be made in the Cloudflare dashboard by the owner (the Wrangler login cannot), and the measurement shows what it would save: one Class B operation per uncached fetch. Nothing reads the library during this plan, releases are immutable so a browser fetches each once, and the pointer is held for five minutes; even 10,000 page loads a day would be about 600,000 operations a month of the 10 million free. The rule is worth adding when an app's real traffic says so, at migration step 2 or later.
  Date/Author: 2026-11-10, agent; a step removed from Milestone 0, for the user's review at its merge.

- Decision: L30 — Bun is 1.4.3, not the 1.3.5 L13 named: it is the version on the owner's machine, where every check of Milestone 1 ran, and `check.yml` pins the same.
  Rationale: a pull request should be checked by the version the work was verified with; gakumas-supportcards' pin is its own.
  Date/Author: 2026-11-11, agent.

- Decision: L31 — support cards and items are filtered by their release time (`viewStartTime`), like skill cards. gakumas-supportcards publishes every support card row without that check; every row is released today, so the two agree.
  Rationale: ADR 0001 says every released entry, and ADR 0002 that nothing unreleased leaks; should the game ever list a support card early, the comparison will report it as missing here, which a person can then read correctly.
  Date/Author: 2026-11-11, agent.

- Decision: L32 — `bun run compare` takes `--theirs <directory or address>`, by default the live site.
  Rationale: the other site is a dependency of the check, passed in like the library's side, so the check can be pointed at a saved copy of those files.
  Date/Author: 2026-11-11, agent.

- Decision: L33 — the sync command is Python, `images/sync_masters.py`, run as `bun run sync-masters`, not the `src/sync-masters.ts` the plan named.
  Rationale: which images the data names is one rule, in `images/wanted.py`; a TypeScript command would have needed a second copy of it.
  Date/Author: 2026-11-13, agent.

- Decision: L34 — the image pipeline's dependencies were resolved afresh (`images/uv.lock`) instead of keeping gakumas-supportcards' lock file.
  Rationale: not intended: the copied lock was deleted while renaming the project. The fresh resolution is what extracted and decoded all 2,928 images, so it is the proven one here.
  Date/Author: 2026-11-13, agent.

- Decision: L35 — `compare --images` asks only the library's address, for the card art and item icons gakumas-supportcards' data names, and does not ask that site whether it serves them.
  Rationale: the question is whether the library lacks something; asking the other site as well would be about 270 requests to its Worker twice a day, which count toward the daily limit this design exists to leave.
  Date/Author: 2026-11-13, agent.

- Decision: L36 — `bun run generate` writes every release the pointer names into the output directory, not only the new ones.
  Rationale: on a runner the directory starts empty, and the image steps and the publication read the releases from it; a kept release has the same hash as before, hence the same bytes.
  Date/Author: 2026-11-13, agent.

- Decision: L37 — the unattended run's token holds account-wide R2 storage write for now, replacing L27's limit to the two buckets, so that the data waiting since 2026-11-16 publishes; #26 then narrows it back to the two buckets by moving the uploads from Wrangler to R2's S3-compatible API, and the account-wide permission is taken off.
  Rationale: L27's token cannot upload through Wrangler (Surprises & Discoveries, 2026-11-16). Of the user's options in job #25 — account-wide only, the S3-compatible API only (about half a day before anything publishes), or the first now and the second next — the third unblocks the data at once and keeps L27's reason in sight: the update job holds this token beside third-party code (GkmasObjectManager, UnityPy, Wrangler), and an account-wide token can write every bucket of the account, the apps' shared bucket included.
  Date/Author: 2026-11-16, user (job #25, answer C).

- Decision: L38 — the unattended run uploads through R2's S3-compatible API with the key pair of a token limited to the two buckets (secrets `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`), not through Wrangler; this narrows the token of L37 back to what L27 wanted (#26). `src/r2.ts` is the one way into a bucket for both sides: with the pair set it signs each request itself with AWS Signature Version 4 (`src/sigv4.ts`, tested against AWS's two published S3 examples), and otherwise runs Wrangler with a person's login, which stays the local way. The image side calls it as `bun src/r2-object.ts put|get`, so a fresh runner no longer starts a download of Wrangler per upload thread, which raced (#23). A half-set pair is an error, never a quiet fall back to Wrangler.
  Rationale: Cloudflare's main API, which Wrangler calls, refuses a token limited to buckets (Surprises & Discoveries, 2026-11-16), and the S3 API is the only one that accepts it. Bun's own S3 client cannot store a Cache-Control with an object, and every object here needs one, so the signing is written here instead; aws4fetch or the AWS command line would have been a new dependency, or one that depends on the runner's image. The secret is not derived from the token's value: Cloudflare documents that derivation only for tokens made through its user-token API, while R2's token page shows the pair for any token it makes.
  Date/Author: 2026-11-16, agent, carrying out the user's answer C to job #25.

- Decision: L39 — what is already stored is learned by listing both buckets through R2's S3 API (ListObjectsV2, 1,000 keys a page): the public bucket under `img/` and every master, about eight requests a run. A file counts as stored only when both its master and its public copy are listed. This replaces L21's one HEAD per image to the public address (#40). A failed listing is retried after 5 and 20 seconds and then stops the command. Only a whole listing counts: a reply that is not a complete ListBucketResult, a page with a missing or repeated continuation token, or a command output whose key count does not match is an error, never "nothing stored" or a partial set. `extract.py` and `upload.py` therefore need the key pair, on a person's machine too, unless `--all` or `--assume-empty` skips the listing. The HEAD checks are deleted, with no fallback.
  Rationale: about 6,000 uncached HEADs a run drew a 429 or a dropped connection now and then, and one of them stopped the run (Surprises & Discoveries, 2026-11-29; #35 only retried them). Of L21's reasons, "Wrangler cannot list a bucket" went with L38, since the run now signs S3 requests itself. A listing reads the bucket, not the address's cache, so the three-minute memory of a 404 no longer needs a query string, and a missing master is now seen directly instead of being inferred from its public copy. "Needs no credentials" is what was given up: the user chose one code path over keeping the HEADs as a fallback for a machine without the pair (job #44, A), since whoever uploads already holds it. A list of stored files kept in the bucket was rejected: it is a second record that can drift from the bucket. A Worker that lists was rejected by ADR 0003. The listing costs about eight Class A operations a run, about 500 a month of the 1 million free.
  Date/Author: 2026-12-01, user (job #41 A, then job #44 A), on the agent's recommendation.

- Decision: L40 — a fifth format, `skill-card-texts` version 1, says what each skill card does at each level: its text, its stamina and its 重複不可 flag, for the same rows as `skill-cards`. The text is a list of lines, each a list of the game's own pieces, not one string; `<nobr>` marks and the empty places for customizations are left out, and the builder stops on any other mark, on an empty piece of a kind it does not know, and on a level the table lists twice.
  Rationale: gkms-tops shows the text at the level a duplicated card is raised to, with what changed marked, and numbers are pieces of their own. Without the stamina, 145 of those rows would look unchanged.
  Date/Author: 2026-12-19, agent, for #46.

- Decision: L41 — a second pointer, `data/latest.v2.json`, names every format; `data/latest.v1.json` is written from it and names only the four formats it can. The next pointer is worked out from version 2, or from version 1 at a site that has no other. Version 2 is uploaded first, so an upload that stops between the two is finished by the next run, with no second release of the same content. Until then, or while a browser still keeps one of them (five minutes), the two can name different releases; each release they name is there and whole, and an app reads one pointer, never both.
  Rationale: version 1 takes a closed list of names, so naming a fifth format there would make every app that reads it refuse the whole pointer. ADR 0004 has an addendum.
  Date/Author: 2026-12-19, agent, for #46.

- Decision: L42 — the larger P-item icon #46 also asked for is not made.
  Rationale: gkms-tops now uses gakumas-tools' pictures, and no other app asked for it.
  Date/Author: 2026-12-19, agent; the change of pictures was the user's.

- Decision: L43 — a sixth format, `skill-card-customized-texts` version 1, says what each card does once customized: its text and stamina with every combination of its customizations' steps, also past the number of them the game allows. The builder writes each customization into the game's own pieces, in the tables' own words, and stops on anything that does not fit.
  Rationale: gkms-tops has to show a customized card's text. An app would otherwise need the game's rules for it, and four more tables. Every combination is 7,995 texts in 2.5 MB, which an app looks up. Combinations past the limit are there because gakumas-tools and gkms-tops let a person pick them.
  Date/Author: 2026-12-19, agent, for #50; that the text must follow the customizations is the user's.

- Decision: L44 — a customization that raises a number raises it on every effect of its kind that the card has at once, under a condition too, and not inside a lasting or delayed effect.
  Rationale: gakumas-tools' simulator adds a card's 成長 to each of its direct gains, and the game's table gives a lasting effect another type. Nine cards have a second number this decides (メイクアップ, コール＆レスポンス); it has not been checked in the game. A step replaces the one before it: the table's steps 1, 2 and 5 are the simulator's totals.
  Date/Author: 2026-12-19, agent, for #50.

## Outcomes & Retrospective

Milestone 0 (2026-11-10): both of its questions were answered as the design hoped, the address serving without a Worker and cache hits costing no read, and Valibot was chosen at 1.7 KB. One step was dropped, the Cache Rule (L29). A Codex review was what made the cache-hit proof clean: the first measurement had reads it could not account for.

Milestone 1 (2026-11-11): the generator, the formats and the comparison exist, and the comparison passes on real data: every support card, skill card, idol and H.I.F. ability gakumas-supportcards publishes is in the library's files and equal, with 1,456 skill card rows and 470 memory abilities only the library has. The copied code needed three real changes (unread effects, scenario tokens, every released row); the rest is new and small. What remains for the plan's purpose: the images (Milestone 2) and publication (Milestone 3).

Milestone 2 (2026-11-13): the address serves an image for everything the data names, 2,928 in all, and the private bucket holds each one's master. The public address therefore holds images before it holds data, which L22 allows: nothing names them yet. The pipeline is gakumas-supportcards' with its sheets removed, its naming widened to every skill card, and what is stored asked of the library's own address. What remains: publishing the data and the unattended run (Milestone 3).

Milestone 3, the first publication (2026-11-13): the library's address now serves what the plan's purpose names: a pointer, the four releases it names, the five format files, and the 2,928 images those releases name; the comparison with gakumas-supportcards, images included, reports no unexpected difference; no app has changed. What remains is for the run to happen with no person involved: the token, the release into `main`, and the scheduled runs themselves.

## Context and Orientation

This repository holds only its scaffold so far: `CLAUDE.md`, `docs/PLANS.md`, `docs/adr/` and this plan. The code this plan builds on lives in the sibling checkout `~/Developer/gakumas-supportcards` (GitHub `tia-tools/gakumas-supportcards`, public), which this plan reads and copies from, at commit `f8be2dd`, but does not change.

Terms, in plain language. The game's tables are YAML dumps of its master data, public at `https://raw.githubusercontent.com/vertesan/gakumasu-diff/main/<Table>.yaml`; each is a list of rows. The asset manifest is the game's list of downloadable files, fetched live from its servers; an image there is a Unity asset bundle (a file in the game engine's packed format) that must be downloaded and decoded. A master is a lossless copy of an image as the game stores it. R2 is Cloudflare's object storage; a bucket on a custom domain is readable by anyone at that address. A Class A operation is a write or a listing, a Class B operation a read; R2's free tier allows 1 million and 10 million a month. A Worker is code Cloudflare runs per request; the account's free plan allows 100,000 such requests a day across every `tia.run` app. Wrangler is Cloudflare's command line tool, run as `bunx wrangler`; it uses a person's login locally and the `CLOUDFLARE_API_TOKEN` environment variable in an unattended job. nudge (`Taka499/nudge`) lets a GitHub Actions job post to the owner's Discord with an OIDC token (a short-lived proof of which repository the job runs in) and no stored secret; it already serves the `tia-tools` organization. A format is the shape of a published file; a release is one update's content in a format; the pointer is the one small file that names each format's newest release (L5, L7).

Game vocabulary. A support card has skills whose values change at certain card levels; the card's 凸 (limit break, 0 to 4) sets its maximum level. An effect of a skill fires on a trigger; the trigger's id is text such as `p_trigger-end_lesson-lesson_vocal-for_hif`, which the library reads into an occasion (the game's phase, `EndLesson`), filters (which occurrences qualify: a Vocal lesson), conditions (what must hold: stamina in a range) and an optional scenario restriction. A P-item is an item a card's event grants. A skill card is a card played in lessons and exams; it exists at upgrade levels, some are drawn differently per idol, and from level 1 it can be customized in steps. A memory ability is an ability a produce memory carries; each belongs to scenario groups (`produce_group-003` is 初星アイドルフェスティバル, H.I.F.). An idol here is a playable character, identified by a four-character id such as `hski`.

What gakumas-supportcards has today, by path there.

The data. `scripts/generate-cards.ts` is the command; `scripts/lib/tables.ts` loads the tables (from `.cache/gakumasu-diff/` when present, else fetched and cached; the environment variable `GAKUMASU_DIFF_CACHE` points it at another copy, which tests use) and checks that each row has the fields read, with their types for the skill card tables. `scripts/lib/build-cards.ts` builds the support cards: for each card, the skills active at each level, the events unlocked at each level and the P-items they grant, sorted so that output is identical byte for byte across machines; it throws on what it cannot represent (an unknown enum value, a dangling id, a value range) and reports, without throwing, the effects it cannot read. `scripts/lib/parse-trigger.ts` reads a trigger id; `scripts/lib/effect-types.ts` is the audit of the game's effect types: which raise a parameter and which are known not to. `scripts/lib/build-skillcards.ts` builds gkms-memomemo's pool, the idol list and the H.I.F. abilities; `isReleased` there decides release from `viewStartTime` and a clock passed in. `scripts/lib/profile-gate.ts`, `scripts/lib/score-snapshot.ts`, `scripts/check-score-stability.ts` and `data/scenarios/` are scoring and stay there. The types of a support card are in `src/engine/types.ts` (`Card`, `Breakpoint`, `ClassifiedEffect`, `ParsedTrigger`, `FilterRef`, `ConditionRef`, `ItemGrant`, `LevelLimits`); the skill card file's are in `data/skillcard-data-file.ts`. The generated modules are committed (`data/*.generated.ts`), and the build (`vite.config.ts`) writes from them `dist/data/cards.v2.json`, `cards.v1.json` and `skillcards.v1.json`, served at `https://gakumas-supportcards.tia.run/data/`.

The images. `scripts/images/` is Python with uv. `extract.py` fetches the manifest through GkmasObjectManager (GPL-3.0, not a package; `fetch-vendor.sh` unpacks it at the commit in `GkmasObjectManager.sha` into `vendor/`, never committed), downloads the bundles wanted and writes, per file, a master and a public copy. `decode.py` decodes a bundle with UnityPy, trying engine versions in order because the bundles have theirs stripped and a wrong one yields nonsense instead of an error. `thumbnail.py` holds the naming patterns and the image rules: card art is stored squashed at 2048 × 1024 and kept as a master at the 16:9 the game shows, 2048 × 1152; icons are 256 × 256 with transparency and kept as stored. `uploads.py` plans uploads (which files the data allows, which are missing, master first); `deployed_site.py` asks the live site by `HEAD`; `r2.py` puts one object with `bunx wrangler r2 object put`, trying twice more after 5 and 20 seconds because the R2 API sometimes fails one put; `upload.py` is the command. `sheets.py` and `sheet_rules.py` build sprite sheets, which the library does not (L20). `skillcards.py` reads the generated TypeScript module as JSON; the library's pipeline reads release files instead. The bucket is `tia-assets`, shared by the apps: `master/` private, `w192/`, `w48/`, `w112/` and `sheet112/` served by gakumas-supportcards' Worker under `/img/`.

The run. `.github/workflows/update-data.yml` runs at 11:30 and 20:30 Japan time: generate, the gates (tests, type check, lint, score stability), images as best effort, then a self-merged pull request and a deploy, and a `notify` job posting to nudge. `scripts/lib/workflows.test.ts` pins the order of its steps.

The readers. gkms-hif-final-stats' Worker fetches `cards.v1.json` and serves card art and item icons from the shared bucket. gkms-memomemo's Worker fetches `skillcards.v1.json`; on its owner's machine it reads the skill card masters and the idols' face masters for images it builds itself. Neither changes in this plan.

## Plan of Work

Four milestones, each a branch and a pull request into `develop`, each closing its issue. A session starting one claims its issue first with the `task-board` skill.

### Milestone 0 (prototyping, #2): the address and the schema library

This milestone answers two questions before anything is built on their answers, and leaves the two buckets in place. Nothing it writes is kept except the buckets, the measurements recorded in this plan, and the chosen library.

The first question is whether serving from a bucket's own address is free of the Workers limit, as L3 assumes. The user approves and runs, or lets the session run, the creation of the bucket `gkms-library` with the custom domain `gkms-library.tia.run`, and of the private bucket `gkms-library-masters` (a job on the board, kind `run`; Concrete Steps has the commands). The session puts one WebP image and one JSON file under the prefix `probe/`, and a CORS policy allowing `GET` and `HEAD` from any origin. It then fetches each file 500 times and has the account's numbers read before and after: the Workers request count for the day, and the bucket's Class A and Class B operation counts (the Cloudflare dashboard shows both; they lag by some minutes, so each reading waits ten). It was to repeat the JSON fetches after adding a Cache Rule that makes the address's JSON eligible for Cloudflare's cache; that step was dropped (L29). It fetches the JSON from a page on another origin (a local file served by `bunx serve` is enough) and sees the response carry `Access-Control-Allow-Origin`. And it asks for a file that does not exist, uploads it, and asks again every 30 seconds, to learn how long a 404 is remembered (L21). The results go into Surprises & Discoveries and ADR 0003. If the Workers request count rises with the fetches, the work stops there: L3 and ADR 0003 are reopened with the user, and Milestones 2 and 3 wait. If a remembered 404 lasts longer than ten minutes, L21 is revisited before Milestone 2. The probe objects are deleted at the end.

The second question is which schema library the formats are written in (L7). A schema library is a small TypeScript library with which one writes a description of a value that is at once its type and a function that checks an unknown value against it. In a scratch directory `prototypes/schema/` the session writes the `idols` format (Interfaces and Dependencies) three times, with Valibot, with Zod's small build (`zod/mini`), and with ArkType, after reading each one's current documentation rather than relying on memory. For each it records: the bytes a minimal page that imports the format and checks a fetched file adds when built with Vite, minified and gzipped; the message for a file in which the third idol's `name` is a number, which must say where the bad value is; whether the rule "each idol id once" can be written inside the schema; whether it type-checks under TypeScript 7 with this repository's strict settings; and its licence and dependencies. The smallest candidate whose message names the place and that passes the other points is chosen; the choice and the numbers are recorded as a decision here and in ADR 0005, and `prototypes/` is deleted in the same pull request.

Acceptance: this plan records the measured counts and the chosen library with its numbers; `https://gkms-library.tia.run/probe/…` answered 200 during the trial and the probe objects are gone after it; the Workers request count did not rise.

### Milestone 1 (#3): the data, generated here

At the end of this milestone, `bun run generate` reads the game's tables and writes the four data files as releases, with the pointer and the format files, into `out/site/`, a directory that mirrors the public bucket; `bun run compare --site out/site` reports no unexpected difference from gakumas-supportcards' live files; and nothing has been uploaded.

The project is set up first: `package.json` (scripts `generate`, `compare`, `test`, `type-check`, `lint`), `tsconfig.json` and `oxlint.config.ts` adapted from gakumas-supportcards without the parts for its page and Worker, `bun.lock`, a `.gitignore` for `node_modules`, `.cache`, `out`, and the Python working directories, and `.github/workflows/check.yml`, which runs the tests, the type check and the lint on every pull request into `develop` with read-only permissions and states at its top what it guards.

The formats come next, each one file under `formats/` written with Valibot (L28) and importing nothing else: `idols.v1.ts`, `support-cards.v1.ts`, `skill-cards.v1.ts`, `items.v1.ts` and `latest.v1.ts`. Each exports the schema, the type derived from it, and a `parse` function that returns the checked value or throws naming the place of the first bad value. The rules beyond shape live in the schema: no empty list of entries, each id once (each id and upgrade level once for skill cards), a pointer path that matches its format, version and release name. Until the first release is published at the public address in Milestone 3 a format may still change; from then on it never does (ADR 0005), and `formats/pinned.test.ts` pins each published file's SHA-256.

The builders are copied and adapted under `src/`. `src/tables.ts` is `scripts/lib/tables.ts` with the item fields the items file needs added and every table's declared fields typed (a field holding a list of nested rows is checked to be a list, and a field the game may leave out is not declared). `src/support-cards/` holds `build.ts`, `parse-trigger.ts` and `effect-types.ts`, changed in three ways: the types come from `formats/support-cards.v1.ts`; an effect that cannot be read is reported as an `unread` entry instead of a held card; and a final `for_<word>` is always read as a scenario restriction carrying the word (L15). `src/skill-cards/build.ts` keeps `isReleased`, the label rules and the idol and ability builders, and replaces the pool rule with "every released row" (L16). `src/idols/build.ts` and `src/items/build.ts` are small and new. Nothing published today can vouch for the rows only the library publishes, so each builder's tests pin, on fixture tables, that every released row comes out exactly once and that an unreleased one does not, and `generate` prints each format's count beside its table's row count. `src/release.ts` is pure: the deterministic text of a file, its SHA-256, a release's name from a clock passed in, and the next pointer given the previous one (L18). `src/build-all.ts` builds the four files and checks each against its format, purely; `src/generate.ts` is the command: it loads the tables, calls that, checks the counts against the previous pointer's (L24), and only then writes. `src/site.ts` reads a published file from a directory or an address, for this command and the comparison. Where the previous pointer comes from is an argument, `--previous <directory or address>`, by default `out/site`.

`src/compare/` is the comparison check (L26): `compare.ts` is pure, taking the two sites' parsed files and returning the differences, each either expected, with a name and a count, or unexpected; `src/compare/main.ts` fetches `https://gakumas-supportcards.tia.run/data/cards.v2.json` and `skillcards.v1.json` and reads the library's side from `--site`. What it compares is in Validation and Acceptance.

The tests of the copied modules come with them and are adapted; each new rule gets a test that is first seen to fail with the rule broken.

Acceptance: from a clean checkout, `bun install`, then `bun run generate` writes four releases and a pointer and prints their counts; a second run writes nothing new and leaves the pointer identical; a run against a copy of the tables with one support card's name changed writes exactly one new release, of `support-cards`; `bun run compare --site out/site` exits 0; `bun test`, `bun run type-check` and `bun run lint` pass.

### Milestone 2 (#4): the images, extracted here

At the end of this milestone, the public bucket holds a display-size copy of every image the newest local release names, the private bucket holds each one's master, and `bun run sync-masters` brings masters to a directory for an app's own image build. The data is still not published; the address serves images only.

`images/` is `scripts/images/` copied and adapted, with its tests: `extract.py`, `decode.py`, `renditions.py` (today's `thumbnail.py`: the naming patterns and image rules, with the kinds `sup` and `acc` added to the skill card pattern and the face given a public copy), `wanted.py` (which file names the data names, replacing `skillcards.py` and the regular expressions over TypeScript source), `site_data.py` (reads the release files the pointer in `--site` names), `local_files.py` (where a run keeps its files), `stored.py` (asks the library's address by `HEAD`, several at a time, replacing `deployed_site.py`), `uploads.py` and `upload.py` (planning and the master-first order, writing to the two buckets instead of two prefixes of one), `r2.py`, `fetch-vendor.sh`, `GkmasObjectManager.sha`, `pyproject.toml` and `README.md`. The sheet modules are not copied.

The rules that change. What may be published is exactly what the data names: card art for each support card, an icon for each item, a face for each idol, and an icon for each skill card, one per idol where its art varies. If the data names an image whose name no pattern recognises, the run stops, so a new kind of asset is noticed instead of skipped. An image the manifest does not offer is listed in the summary and does not stop anything; one it offers that fails to download, decode or upload stops the run (L23). `extract.py` and `upload.py` write a summary file, `out/images-summary.json`, with the counts and the names not offered, for the daily run's report.

The first upload is done from a person's machine, not by the unattended run: about 2,900 files, each a master and a public copy. The session times the first fifty puts, writes the estimate here, and runs the rest with several puts at a time.

`images/sync_masters.py`, run as `bun run sync-masters`, is the sync command (L9, L33): for each image the newest published data names, or those matching `--only`, it downloads the master from `gkms-library-masters` with `bunx wrangler r2 object get`, skipping files already in the destination, using the person's Wrangler login.

Acceptance: `uv run pytest` passes in `images/`; `uv run upload.py --dry-run` reports nothing missing after the upload; `curl -I https://gkms-library.tia.run/img/w192/img_general_csprt-3-0110_full.webp` answers 200 with `content-type: image/webp` and the immutable Cache-Control, and the same for one item icon, one face and one skill card icon; a master's name at the public address answers 404; `bun run sync-masters -- --dest /tmp/masters --only 'img_sd_'` leaves 13 files there, and a second run downloads none.

### Milestone 3 (#5): the unattended run

At the end of this milestone the library publishes by itself. Before publishing, `daily` reads `out/images-summary.json` and stops unless `extraction_complete` and `upload_complete` are both true (Milestone 2's review; `images/README.md` § The commands). `src/publish.ts` uploads what `out/site/` holds and the public address lacks, in the order of L22: format files, releases, the pointer last, each with its Cache-Control (L18), then fetches the pointer back from the address, past the cache, and checks that it and every release it names parse and hash as expected. `src/daily.ts`, run as `bun run daily`, is the whole run in order: generate with the previous pointer read from the public address; the image steps of Milestone 2; publish; then the comparison check with `--images`, whose result is reported but does not undo anything (L26). It writes a short summary for the report: which formats got a new release, with counts; images uploaded; images not offered; the comparison's verdict.

`.github/workflows/update.yml` runs it at 11:50 and 20:50 Japan time and by hand (with an `allow-fewer` input), on `develop` as the default branch, checking out `main` (L25). Its job has no permissions beyond reading the repository; the Cloudflare token and account id come from secrets (L27). A second job, `notify`, with only `id-token: write`, posts to nudge when the run failed or was cancelled, when anything was published, when the comparison found an unexpected difference, when the run was started by hand, and on Monday's morning run regardless. The file states at its top what it guards. A test, as in gakumas-supportcards, pins the order of `daily`'s steps, so that a later edit cannot move the pointer before the releases.

The user creates the token and the two secrets (a job on the board, kind `run`), and approves the release merge of `develop` into `main` that puts the code where the schedule runs it. The first run is started by hand. `README.md` is written: what the library publishes and where, how an app reads the pointer and a release, how it copies a format file, and how to run each command. `CLAUDE.md`'s Architecture, Setup, Build and Test sections are filled in. When the acceptance below has passed, the plan is closed out with the `close-out` skill.

Acceptance: the plan's own, in Validation and Acceptance.

## Concrete Steps

Commands are run from the repository root, `~/Developer/gkms-library`, unless a directory is given. This section is extended with real transcripts as each milestone runs.

Starting any milestone:

    python3 -I ~/.claude/skills/task-board/board.py check
    python3 -I ~/.claude/skills/task-board/board.py sync
    git fetch origin
    git switch -c <branch> origin/develop
    python3 -I ~/.claude/skills/task-board/board.py claim <N> --branch <branch> --worktree .

Milestone 0, the buckets (after the user's approval; `<zone id>` is the id of the `tia.run` zone, shown on its overview page in the Cloudflare dashboard):

    bunx wrangler whoami
    bunx wrangler r2 bucket create gkms-library
    bunx wrangler r2 bucket create gkms-library-masters
    bunx wrangler r2 bucket domain add gkms-library --domain gkms-library.tia.run --zone-id <zone id>
    bunx wrangler r2 bucket cors set gkms-library --file infra/cors.json
    bunx wrangler r2 bucket cors list gkms-library

`infra/cors.json` allows `GET` and `HEAD` from any origin and is committed. As run on 2026-11-10 (Wrangler 4.159.0; the zone id of `tia.run` is `40b326f4c0eddf72436b00e523e8e2a7`, and `--force` skips the confirmation):

    $ bunx wrangler r2 bucket domain add gkms-library --domain gkms-library.tia.run --zone-id 40b326f4c0eddf72436b00e523e8e2a7 --min-tls 1.2 --force
    ✨ Custom domain 'gkms-library.tia.run' connected successfully.
    $ bunx wrangler r2 bucket cors list gkms-library
    allowed_origins:  *
    allowed_methods:  GET, HEAD
    max_age_seconds:  86400
    $ bunx wrangler r2 bucket dev-url get gkms-library-masters
    Public access via the r2.dev URL is disabled.

The masters bucket has no custom domain and no public address. Putting and fetching the probe:

    bunx wrangler r2 object put gkms-library/probe/a.webp --file <any small webp> --content-type image/webp --cache-control "public, max-age=31536000, immutable" --remote
    bunx wrangler r2 object put gkms-library/probe/a.json --file <any small json> --content-type application/json --cache-control "public, max-age=300" --remote
    for i in $(seq 500); do curl -s -o /dev/null -w "%{http_code} %header{cf-cache-status}\n" https://gkms-library.tia.run/probe/a.webp; done | sort | uniq -c

The last line prints how many answers were 200 and how many came from Cloudflare's cache (`HIT`) or from the bucket (`MISS`, `DYNAMIC`). As run: `500 200 HIT` for `a.webp` and `500 200 DYNAMIC` for `a.json`. No Cache Rule was added (L29).

Milestone 1:

    bun install
    bun run generate
    bun run generate
    bun run compare --site out/site
    bun test && bun run type-check && bun run lint

As run on 2026-11-11, with `.cache/` deleted first so the tables are fetched:

    $ bun run generate
    idols v1: 13 idols of 25 rows — new release 20261111T2300Z-001d92d5
    items v1: 1104 items of 1104 rows — new release 20261111T2300Z-f87c4c94
    skill-cards v1: 1817 cards (476 ids) of 1817 rows, 585 abilities of 585 rows — new release 20261111T2300Z-0259401d
    support-cards v1: 212 cards of 212 rows, 0 unread — new release 20261111T2300Z-0513c9bc
    wrote out/site/data/latest.v1.json
    $ bun run generate
    idols v1: 13 idols of 25 rows — unchanged
    items v1: 1104 items of 1104 rows — unchanged
    skill-cards v1: 1817 cards (476 ids) of 1817 rows, 585 abilities of 585 rows — unchanged
    support-cards v1: 212 cards of 212 rows, 0 unread — unchanged
    pointer unchanged
    $ bun run compare --site out/site
    expected   1456 × skill cards only here (that site publishes one app's pool)
    expected   470 × memory abilities only here (that site publishes H.I.F.'s, of its pool)
    no unexpected difference
    $ bun test
    125 pass, 0 fail

An expected difference is printed only when its count is not zero. With a copy of the tables in which one support card's name was changed (`GAKUMASU_DIFF_CACHE=<copy> bun run generate`), the run printed `unchanged` for three formats and `new release` for `support-cards` only; with one idol made unplayable it printed `idols v1 would list 12 entries, fewer than the 13 of …` and `Nothing written.`, and exited 1. The releases are 500 bytes (idols), 209 KB (items), 987 KB (skill cards) and 1,587 KB (support cards).

Milestone 2, in `images/`, as run on 2026-11-13:

    $ ./fetch-vendor.sh
    GkmasObjectManager 2d378780786f561a3c94e1cc171e275bfac0d38d unpacked into vendor/
    $ uv sync
    $ uv run pytest
    55 passed
    $ uv run extract.py --all
    manifest 205100:0085: the data names 2928 image(s); 0 served by https://gkms-library.tia.run; 2899 to extract; 0 not offered by the game
    converted 2899 of 2899 into …/out/masters and …/out/site/img
    $ uv run upload.py
    the data names 2928 image(s): 50 already served, 2878 to upload, 0 not on disk (0 of them not offered by the game)
    uploaded 2878 of 2878 (1178 s), last img_sd_ttmr_face-00.webp
    $ uv run upload.py --dry-run
    the data names 2928 image(s): 2928 already served, 0 to upload, 0 not on disk (0 of them not offered by the game)

`--all` extracts without asking the address, for the first run; without it `extract.py` fetches only what the address does not serve. The 2,899 follow a sample of 29 extracted first, and the 2,878 a first 50 uploaded to time them. From the root:

    $ bun run sync-masters -- --site out/site --dest /tmp/masters --only 'img_sd_'
    the data names 2928 image(s); 13 master(s) to download into /tmp/masters
    downloaded 13 master(s)

`--site out/site` is needed until Milestone 3 publishes the data; after that the command reads the public address by default. At the address: `img/w192/img_general_csprt-3-0110_full.webp`, `img/w48/img_general_pitem_2-004.webp`, `img/w112/img_sd_hski_face-00.webp` and `img/w112/img_general_skillcard_act-2_009-hski.webp` each answer 200 `image/webp` with `cache-control: public, max-age=31536000, immutable`, and `img_sd_hski_face-00.webp`, a master's name, answers 404.

Milestone 3. The first publication, as run on 2026-11-13 on the owner's machine with the Wrangler login:

    $ bun run daily
    == generate: bun src/generate.ts --previous https://gkms-library.tia.run
    idols v1: 13 idols of 25 rows — new release 20261113T1751Z-001d92d5
    items v1: 1104 items of 1104 rows — new release 20261113T1751Z-f87c4c94
    skill-cards v1: 1817 cards (476 ids) of 1817 rows, 585 abilities of 585 rows — new release 20261113T1751Z-0259401d
    support-cards v1: 212 cards of 212 rows, 0 unread — new release 20261113T1751Z-0513c9bc
    == extract images: uv run extract.py --base-url https://gkms-library.tia.run
    manifest 205100:0085: the data names 2928 image(s); 2928 served by https://gkms-library.tia.run; 0 to extract; 0 not offered by the game
    == check the images are complete: bun src/daily.ts --check-images
    every image the data names and the game offers is stored
    == publish: bun src/publish.ts --address https://gkms-library.tia.run
    0 file(s) already at https://gkms-library.tia.run, 10 to upload
    uploaded formats/idols.v1.ts
    … (four more format files, four releases)
    uploaded data/latest.v1.json
    https://gkms-library.tia.run/data/latest.v1.json, the 4 release(s) it names and the 5 format file(s) read back and checked
    == compare: bun src/compare/main.ts --site out/site --images --address https://gkms-library.tia.run --summary out/compare-summary.json
    no unexpected difference
    Library update: published

A second `bun run daily` printed `unchanged` for each format, `10 file(s) already at …, 0 to upload` and `Library update: nothing new`. `bun run daily --dry-run` does everything but upload and prints what it would send. At the address, the pointer answers `application/json` with `cache-control: public, max-age=300`, a release `application/json` and a format file `text/plain; charset=utf-8`, both immutable, and `formats/idols.v1.ts` is byte for byte the repository's file.

On GitHub, once the secrets exist and `main` holds the code:

    $ gh workflow run update.yml --ref develop
    $ gh run watch 43496774597 --exit-status
    update: success, notify: success (2026-11-13T19:55:45Z to 19:58:10Z)

    idols v1: 13 idols of 25 rows — unchanged   (and the three other formats)
    manifest 205100:0085: the data names 2928 image(s); 2928 served by https://gkms-library.tia.run; 0 to extract; 0 not offered by the game
    10 file(s) already at https://gkms-library.tia.run, 0 to upload
    no unexpected difference
    Library update: nothing new

That run uploaded nothing, so it made no call that needs the Cloudflare token: the token is proven by the first run that has something to upload, and a token that fails then fails the run before the pointer moves, which the notify job reports.

## Validation and Acceptance

Each milestone's acceptance is in Plan of Work. At the end of the plan, all of the following hold.

The address serves a pointer, the releases it names and the images they name. `curl -s https://gkms-library.tia.run/data/latest.v1.json` returns a file that `formats/latest.v1.ts` accepts and that names one release for each of the four formats; each named path answers 200 with `content-type: application/json` and the immutable Cache-Control, and its SHA-256 is the one the pointer gives; `https://gkms-library.tia.run/formats/idols.v1.ts` returns the file in the repository byte for byte. For every image name the releases give, the public address answers 200, except those the last run's summary lists as not offered by the game.

Two consecutive scheduled runs succeed with no person involved, and the Monday message arrives.

The comparison check reports no unexpected difference. It checks that: the level limits are equal; every support card id gakumas-supportcards lists is in the library's file, and each such card is equal once the library's scenario tokens are mapped as gakumas-supportcards maps them (`hif` and `hif_memory` to `hif`, `hajime_legend` and `hajime_legend_ssr` to `hajime-legend`, and `nia_master` to `nia_master`, underscore kept, since that site has no id of its own for it); every reason in gakumas-supportcards' `held` list is either one of the library's `unread` entries or a scoring reason (it says `no route profile number`), and every `unread` entry appears there; the idol lists are equal in ids, names and order; every skill card of gakumas-supportcards' file, by id and upgrade level, is in the library's and equal in name, plan, rarity, type, order, guide labels, art and customization; every H.I.F. ability there is in the library's with the same card and the group `produce_group-003`; every item a support card grants is in the items file with the same name and icon; and, with `--images`, every card art and item icon gakumas-supportcards' site serves for its data is served under the same name by the library. The expected differences it names and counts are the support cards, skill cards and abilities only the library has, the absence of `held`, and the scenario tokens. The two sites read the tables at different times, and gakumas-supportcards stays an update behind when one of its gates refuses it, so a card that differs can be such a lag and not a loss: the report lists each unexpected difference for a person to judge, and the plan's acceptance needs one run, made while both sites are on the same update, that reports none.

The account's Workers request count does not rise with requests to the address (measured in Milestone 0: 1,000 fetches, no Worker request).

No app has changed: no commit in gakumas-supportcards, gkms-hif-final-stats or gkms-memomemo belongs to this plan, and nothing was written to the bucket `tia-assets`.

## Idempotence and Recovery

Every command can be run again. `generate` writes a release only for content the previous pointer does not already name, so a second run writes nothing. An upload sends only what the address lacks, and writing the same object twice is harmless. Releases never change and the pointer moves last, so a run that fails partway leaves the last good release in place and can simply run again; what it had already uploaded is reused.

A bad release that did get published is undone by putting back the pointer: write a pointer naming the previous release of that format (its name is in the bucket's listing in the dashboard, and in the run summaries) and put it at `data/latest.v1.json`. The bad release file stays, unnamed. A format file published wrong is never replaced, since it is stored as immutable and may be cached anywhere: the fix is the next version number, published beside it (ADR 0005).

Nothing in this plan writes to the shared bucket `tia-assets` or changes gakumas-supportcards. Removing the library's two buckets, its domain, its token and its two repository secrets undoes the plan.

## Artifacts and Notes

The counts the milestones' numbers come from. Tables fetched 2026-11-10: `SupportCard` 212 rows, `ProduceCard` 1,817 rows (476 ids; 141 ids drawn per idol; levels 0–3), `MemoryAbility` 585, `ProduceItem` 1,104, `Character` 25 (13 playable). Live files of gakumas-supportcards, 2026-11-10: `cards.v2.json` 212 cards, 0 held, 56 distinct granted items; `skillcards.v1.json` 13 idols, 361 cards, 115 H.I.F. abilities. Expected public images: 212 card art, 13 faces, 335 + 141 × 13 = 2,168 skill card icons, and 535 item icons (one per distinct `assetId`); 2,928 in all, as extracted and uploaded on 2026-11-13.

The schema library trial (Milestone 0, 2026-11-10; `prototypes/schema/`, Vite 8.3.7, target es2022, sizes of the one built script):

    candidate          version   minified   gzipped   added over no check (gzipped)
    no check           —             771       466        —
    Valibot            1.5.0       5,769     2,182    1,716
    Zod (zod/mini)     4.6.7      17,612     6,137    5,671
    ArkType            2.2.9     155,677    46,720   46,254

    the third idol's name is a number
      Valibot   idols.2.name: Invalid type: Expected string but received 3
      Zod       idols.2.name: Invalid input
      ArkType   idols[2].name must be a string (was a number)
    an id twice
      Valibot   idols.2: this idol's id appears earlier in the list
      Zod       idols.2.id: this idol's id appears earlier in the list
      ArkType   value at [2].id must be an id not used earlier in the list
    an extra key
      Valibot   extra: Invalid key: Expected never but received "extra"
      Zod       (file): Invalid input
      ArkType   extra must be removed

    bunx tsc --noEmit: exit 0 for all three (TypeScript 7.0.2, strict, noUncheckedIndexedAccess)

## Interfaces and Dependencies

The public address, as bucket keys of `gkms-library`:

    data/latest.v1.json                          the pointer; the only object that changes under its name
    data/<format>/v<N>/<release>.json            a release, e.g. data/support-cards/v1/20261110T0300Z-1a2b3c4d.json
    formats/<format>.v<N>.ts                     the format's schema file, as in the repository
    img/w192/img_general_<assetId>_full.webp     support card art, 192 × 108
    img/w48/<assetId>.webp                       item icon, 48 × 48, e.g. img_general_pitem_2-004.webp
    img/w112/img_sd_<idol id>_face-00.webp       idol's face, 112 × 112
    img/w112/<asset>[-<idol id>].webp            skill card icon, 112 × 112

The private bucket `gkms-library-masters` holds each image's master under its file name, with no prefix, stored `private, no-cache`.

The formats, as TypeScript shapes; the schema files in `formats/` are their source once written, and may refine names until first publication.

    // formats/latest.v1.ts
    interface Latest { pointerVersion: 1; files: readonly LatestFile[] }           // one per format and version, sorted
    interface LatestFile { format: "idols" | "support-cards" | "skill-cards" | "items"; formatVersion: number;
                           release: string; path: string; sha256: string; entries: number }

    // formats/idols.v1.ts
    interface IdolsFile { formatVersion: 1; idols: readonly Idol[] }               // the game's order
    interface Idol { id: string; name: string }                                    // "hski", "花海咲季"

    // formats/support-cards.v1.ts — Card, Breakpoint, ClassifiedEffect, ParsedTrigger, FilterRef, ConditionRef,
    // ItemGrant and LevelLimits as in gakumas-supportcards' src/engine/types.ts at f8be2dd, except that
    // ParsedTrigger.scenario is the game's token
    interface SupportCardsFile { formatVersion: 1; levelLimits: LevelLimits; cards: readonly Card[]; unread: readonly Unread[] }
    interface Unread { cardId: string; cardName: string; reason: string }       // one per card and distinct reason

    // formats/skill-cards.v1.ts — SkillCard as in gakumas-supportcards' data/skillcard-data-file.ts, with
    // type "active" | "mental" | "trouble" and the added field origin
    interface SkillCardsFile { formatVersion: 1; cards: readonly SkillCard[]; memoryAbilities: readonly MemoryAbility[] }
    interface Origin { tag: "none" | "starter" | "idolUnique"; supportCard: string | null; idolCard: string | null }
    interface MemoryAbility { id: string; groups: readonly string[]; card?: string }   // card: H.I.F. rows only

    // formats/items.v1.ts
    interface ItemsFile { formatVersion: 1; items: readonly Item[] }               // by id
    interface Item { id: string; name: string; assetId: string; rarity: "N" | "R" | "SR" | "SSR";
                     plan: "free" | "sense" | "logic" | "anomaly"; cap?: number;
                     originSupportCard: string | null; originIdolCard: string | null }

Functions that must exist at the end of Milestone 1:

    // src/release.ts
    export function fileText(file: unknown): string                               // deterministic JSON
    export function sha256Hex(text: string): string
    export function releaseName(now: Date, sha256: string): string                // "20261110T0300Z-1a2b3c4d"
    export function nextPointer(previous: Latest | null, built: readonly Built[], now: Date): { pointer: Latest; fresh: Fresh[] }
    export function fewerEntries(previous: Latest | null, built: readonly Built[]): string[]            // empty when none would shrink

    // src/compare/compare.ts
    export function compare(theirs: Theirs, ours: Ours): Difference[]
    export interface Difference { kind: "expected" | "unexpected"; name: string; count: number; examples: readonly string[] }

The commands: `bun run generate [--previous <directory or address>] [--allow-fewer]`; `bun run compare --site <directory or address> [--theirs <directory or address>] [--images]` (`--images` from Milestone 3); `bun run publish [--out <directory>] [--address <address>] [--dry-run]`; `bun run daily [--dry-run] [--allow-fewer] [--address <address>]`; `bun run sync-masters -- --dest <directory> [--only <regular expression>]`; in `images/`, `uv run extract.py [--site <directory or address>] [--all] [--only <regular expression>] [--force]` and `uv run upload.py [--site <directory or address>] [--dry-run] [--assume-empty] [--jobs <n>]`, `--site` being `out/site` by default.

Dependencies: Bun 1.4.3 (L30), TypeScript 7, Oxlint with tsgolint, `js-yaml`, and Valibot 1 (L28), which each app will also need at the same major version to use a copied format file; Python 3.11 or 3.12 with uv, Pillow, UnityPy 1.10.18 or older, and GkmasObjectManager at a pinned commit, fetched and never committed (GPL-3.0; it is run, not distributed); Wrangler 4 through `bunx`; the GitHub Actions `actions/checkout`, `oven-sh/setup-bun`, `astral-sh/setup-uv` and `Taka499/nudge/actions/notify`, each pinned to a commit as in gakumas-supportcards' workflows.

---

Revision note, 2026-11-10 (#1): the milestones, Concrete Steps, Validation, Recovery and Interfaces were written out from a full reading of gakumas-supportcards at `f8be2dd`, replacing the outline of the draft. Surprises gained seven observations from that reading; decisions L13–L27 were added, all the agent's and for the user's review, among them the six points the design session had left to this plan (image sizes, images before data, a failed run publishing nothing, nudge, the schedule, sheets and plain skill card icons). The pointer's path became `data/latest.v1.json`, since the pointer has a format of its own. One question stays open as job #6.

Revision note, 2026-11-10 (#1, after a Codex review of the above): L22 now says what "publishes nothing" means (the pointer does not move); the comparison no longer calls a support card only the library has unexpected, and its acceptance is one clean run while both sites are on the same update, because gakumas-supportcards can stay behind; `unread`, the conversion of memory abilities and the count L24 guards are spelled out; the builders of rows nothing else publishes get completeness tests; a wrongly published format file is never replaced. That version 1 reads the effects of support cards only, narrower than ADR 0001's wording, became job #7.

Revision note, 2026-11-10 (#1, after the user's answers): job #6 A settled L20, and job #7 A settled the scope of the effect reading, recorded as an addendum to ADR 0001; the passages that said "pending" were updated.

Revision note, 2026-11-09 (#2): the schema library trial ran and chose Valibot (L28); its numbers were added to Artifacts and Notes, and Milestone 1 and the dependencies now name it.

Revision note, 2026-11-10 (#2, the address measured): the buckets and the domain exist; five observations record what was measured; L21 gained the per-run query string, and L29 drops the Cache Rule from this plan, which Milestone 0's text and Concrete Steps now say.

Revision note, 2026-11-10 (#2, after a Codex review): the claim that a cache hit is no Class B operation rested on a count with about 60 reads not all accounted for, so it was measured again with a baseline and a final reading (646 to 647 across 1,000 cache hits); L18's rationale now says the pointer's five minutes are a browser's, not Cloudflare's cache; L3 and L7 no longer speak of Milestone 0's two results as future.

Revision note, 2026-11-11 (#3, Milestone 1 done): Progress, Concrete Steps (the real transcript) and Outcomes were updated; three observations and decisions L30–L32 were added; the table counts in Artifacts and Notes were corrected from freshly fetched tables, the first ones having come from a cache of two ages.

Revision note, 2026-11-12 (#3, after a Codex review of Milestone 1's code): a release file is never overwritten with other content (`src/files.ts`), where it would have been if two contents ever shared a name; `support-cards` refuses a card's reason listed twice in `unread`; a release's name must be a real date and time; each format file now says that `parse` checks shape and uniqueness, not the orders its comments name; and the comments that said a failed run "writes nothing" now say what L22 says, that the pointer is written last. One finding was answered, not fixed: that the comparison's `canonical` writes 0 and -0 alike and drops `undefined` keys. It is only given values parsed from JSON, where no key is `undefined` and the two zeros are one number to any reader; its comment now says so.

Revision note, 2026-11-13 (#4, Milestone 2 done): Progress, Concrete Steps (the real transcript), Outcomes and the image counts were updated; two observations and decisions L33 (the sync command is Python) and L34 (the lock file was resolved afresh) were added.

Revision note, 2026-11-13 (#4, after a Codex review of Milestone 2's code): the summary file could excuse a missing image wrongly, by a list left from an earlier run, from other data, or from a run over a part of the images, and `--limit` could leave images out while both commands exited 0. Now every extraction starts the summary anew, it records which set of names it is about and whether the run looked at all of them, `upload.py` accepts its `not_offered` list only then, and both commands record whether they were complete; Milestone 3's `daily` is to stop on an incomplete one. About 2.6 % of the first upload's puts (148 of 5,756) failed once and passed on the retry.

Revision note, 2026-11-13 (#5, Milestone 3 built, after a Codex review of its code): Progress splits Milestone 3 into what is built and what remains; one observation (scheduled runs start hours late here, and the `timezone` key works) and decisions L35 and L36 were added. Of the review's five findings three were fixed: a comparison that crashes is now a failure of the report, not "no difference"; the publication reads its format files back as well; and the daily run removes an earlier run's report before it starts. Two were answered. That a schedule's `timezone` key is invalid: gakumas-supportcards' workflow uses it and runs twice a day, at times that fit Japan time and cannot fit UTC. That a kept release written locally could differ from the address's: an entry is kept only when the content's SHA-256 equals the one the pointer names, and the publication refuses a file that differs anyway.

Revision note, 2026-11-13 (#5, the first publication): Progress, Outcomes and Concrete Steps record it; the format files are frozen from now on and pinned by `formats/pinned.test.ts`.

Revision note, 2026-11-13 (#5, the first run on GitHub): Progress and Concrete Steps record it, and that it could not prove the token, having nothing to upload.

Revision note, 2026-11-16 (#5, the first run that uploads): Progress, Surprises and decision L37 record that the bucket-limited token of L27 cannot upload through Wrangler, and the user's answer to job #25.

Revision note, 2026-11-16 (#5, the token proven): Progress records the run that published with the account-wide token; what remains no longer lists proving the token.

Revision note, 2026-11-16 (#26, #23, after a Codex review of the branch): decision L38 records how the uploads reach the two buckets with a token limited to them. The review found the signing correct for every key the library writes, and the order and retries unchanged; its one finding was fixed: a failed request logged R2's error body, which can carry the access key id, and an exception's message, which can name the account's endpoint, and now logs only the status and R2's error code. Before the merge, the user made the two-bucket token on R2's own page, stored its key pair as the secrets `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`, and from their own terminal read one master (`img_sd_hkne_face-00.webp`) through `bun src/r2-object.ts get` and wrote the same bytes back through `put`, both exiting 0 (job #27): the signing works against R2 with that token, for reading and for writing.

Revision note, 2026-11-29 (#35): Surprises & Discoveries records the HEADs the address leaves unanswered, and that the image check now asks them again before it stops the run.

Revision note, 2026-12-01 (#40): decision L39 replaces L21's per-image HEADs with a listing of both buckets through R2's S3 API. After a Codex review of the branch, Surprises & Discoveries records that a Bun output cut short at exit had made a partial listing possible, and L39 now says that only a whole listing counts. Three Codex rounds hardened the page parser to fail closed on anything but a whole, well-formed ListObjectsV2 page. Two findings were answered, not changed: a failed request still logs R2's error code beside its status, as L38's review settled, since the code is what makes a refusal diagnosable; and `extract.py` and `upload.py` exit 1, not the list command's 3, when the key pair is missing, since no caller tells the codes apart and the reason is printed.

Revision note, 2026-12-19 (#46): decisions L40 to L42 add the skill cards' texts and the second pointer, for gkms-tops. Surprises & Discoveries records the search tag that stopped the runs from publishing.

Revision note, 2026-12-19 (#50): decisions L43 and L44 add the customized skill cards' texts, for gkms-tops.
