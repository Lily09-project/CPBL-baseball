# CPBL-baseball: interface design

References: [nike design analysis](https://github.com/VoltAgent/awesome-design-md/blob/main/design-md/nike/DESIGN.md) for the layout concept and [WIRED design analysis](https://github.com/VoltAgent/awesome-design-md/blob/main/design-md/wired/DESIGN.md) for type and editorial rules, curated by VoltAgent. This is an independent adaptation; no affiliation, brand assets or proprietary fonts.

## Concept: a sports daily's front page

The site reads like a monochrome sports newspaper. The snapshot date is the edition date, the computed headline insight is the lead story, the experiments are secondary stories, and every table is a box score.

- **Masthead.** One ruled row on every page: nameplate, section index, search. Under it a full-width ink status bar carries the edition date from `provenance.json` and says the data is frozen. Phones get the nameplate with search, a one-row section index of five 48px cells, then the status bar.
- **Front page.** The computed conclusion is the headline (the leader's first-place probability as the largest figure), with a title-odds bar and list beside it as the evidence; then three question cards (question, method, a preview of the answer), the standings with the luck bar drawn in its own column plus a how-to-read sidebar, and a one-line trust strip.
- **Feature spreads.** Lineup lab and season simulation open with an oversized headline beside the deck; editor's notes (freeze notice, assumptions) run underneath. The lineup editor is a scorecard of nine ruled rows; the method note is a boxed sidebar.
- **Box scores.** Tables use 14px tabular figures, a 2px rule above the head and below the body, and 1px hairlines between rows.
- **Rules, not boxes.** Sections start with a 1px ink rule (4px for major sections); columns are separated by hairlines drawn inside the page.

## Type

Platform CJK faces only (`PingFang TC`, `Microsoft JhengHei`, `Noto Sans CJK TC`) with weights 400 and 700; the variable Noto Sans TC face cost about 0.9 s of first layout on a 4x-throttled phone. Headlines balance their lines and break between phrases; body copy uses `line-break: strict` and default wrapping (`text-wrap: pretty` is limited to decks for layout cost).

## Editorial rules

參考 awesome-design-md（MIT）的 WIRED DESIGN.md 版面與字體規則，配色維持本站。The Verge DESIGN.md is used for headline rhythm only. Nothing else is taken: no colours (including the reference's link blue), fonts, logos or wording.

- **Three-tier type ladder.** `--font-display` for headlines (h1–h3, stat values, story step figures): Georgia for Latin and figures, then a platform Ming face only where a good one ships (`Songti TC`, `Noto Serif CJK TC`, `Source Han Serif TC`), otherwise the platform sans. `--font-body` is the CJK sans for reading; `--font-meta` (sans, 13px, tracked `0.06em`) carries kickers, bylines, datelines, nav, buttons, table heads and stat labels. Serif for narrative, sans for structure: h4 labels stay sans. Headlines keep weight 700 because CJK at 400 has too little colour on screen.
- **Headline hierarchy.** `--display-hero` (banner, spread openers, ≈88px) > `--display-lg` (lead story and inside-page h1, ≤50px) > `--display-md` (section headlines, ≈30px) > `--display-sm` (story cards, box titles, column heads, ≈23px). Figures in the numbers strip stay below the lead headline. Display leading is tight (1.04–1.3); reading copy is 1.7.
- **Rhythm.** Kicker 8px above the headline, headline 12px above the deck, metadata 8px under the deck.
- **Story cards.** Kicker (serif step figure + sans tag), serif headline, deck, then a metadata line on a hairline. On phones cards become story rows divided by one hairline each.
- **Metadata rows.** `.meta-row`: small sans items split by a short 1px divider drawn inside the item, so 44px tap targets don't stretch the rule. Used for the lead story's byline links.
- **Magazine grid.** Phone (≤640px): every grid is one column, question cards stack, the standings drop win%, run differential and the luck bar. Tablet (641–1099px): three-up question cards, two-up trust strip. Desktop (≥1100px): hero 7:5, standings + sidebar 8:4, four-up trust strip, column rules between cards.
- **Rules and radius.** 4px ink rule opens a major section, 1px ink rule a minor one, hairlines separate rows and columns. Every shape is square (`--radius-none`); only the loading spinner is round (`--radius-full`).
- **Ballpark language (v5.2).** The front page opens on a green outfield band (mown stripes, a clay infield arc) carrying the answer in white and a dark scoreboard with one digit tile per character; page paper is warm white and cards stay white on it. Each experiment owns a colour: real talent green, lineup clay, season navy; the footer carries a four-colour strip. Section heads end in a stitched rule. Sections are separated by generous white space instead of boxed frames.
- **Elevation.** Flat; hairlines and ink rules carry hierarchy. No drop shadows (`--shadow: none`), including the search dialog.
- **Masthead.** Status bar and nav in the metadata face; the same one-row masthead on every page.
- **One colour rule for ranked data.** Every chart that ranks teams or players uses `rankColour()` (`web/src/lib/palette.ts`): the focus or first place is green (`--chart-2`), then ink (`--chart-1`), brown (`--chart-3`), blue (`--chart-4`); a zero or not-applicable value is grey. In the comparison plot each player also gets a shape (● ■ ◆) so the colours are never the only cue.
- **Answer first.** An inside page leads with its answer as the largest figure (e.g. the season page's title probability), then the evidence; method notes and limits go in one closed 「方法與限制」 disclosure whose chips (data frozen, scenario analysis) stay visible when it is closed.
- **Before a run.** Panels that fill after a simulation show a grey outline of the result (empty figures, placeholder bars) in the same place, so nothing jumps when the numbers arrive.
- **Share images.** `npm run og-images` reads the published data files and prints the answer figure (title odds, the biggest small-sample shrinkage, snapshots passed) on the season, talent and data cards; pages without one fixed answer keep their question.

## Contracts

Colour values live only in `tokens.css`; no colour literal may be added anywhere else. Since v5.2 the palette has three additions, all defined there: `--paper-warm` (the page paper, `#faf7f0`) and two soft tints, `--clay-soft` and `--navy-soft`, of hues the data already uses. Any further token may only alias or mix (`color-mix`) existing ones. Every text/background pair must keep WCAG AA contrast (ink, muted, green, clay and navy text on the paper and the tints; white on the solid green, clay and navy). Keep semantic data colours distinct from decorative accents. Preserve data labels, warnings, freeze notices, keyboard focus, chart tables, cancellation and existing route contracts. No external font or asset requests. Controls are at least 44px tall. `main` reserves a full viewport so the footer never shifts while data loads. All pages reflow at 200% text; wide data tables scroll inside named keyboard-accessible regions. No infinite animation on loaded content; motion respects `prefers-reduced-motion`.

## Answer first (2026-12-25)

This section replaces earlier notes on the masthead, front page, section openers, section colours, boxes and the footer where they differ.

- **Paper is white** and green is the only section colour. Clay marks the runner-up, raw figures and values below average. Navy and ink follow in `RANK_COLOURS`.
- **Masthead.** Name, sections and search over a 3px double rule; the current section has a green underline. The edition line sits below. The footer opens with the same double rule on white.
- **The answer is the largest line.** `PageHead` holds a small static page name (the `h1`); `Answer` follows with one sentence computed from the data on the page. The front page and player pages keep their own headline.
- **Headings** use the reading face at 700. Georgia is kept for figures.
- **Sections** open with a 2px rule. Tables have one ink rule under the head and hairlines below. Fills are reserved for tracks, the segmented control and the simulation scoreboard (`--board`).
- **Favourites.** A star is the only control for saving a player: outline when off, filled green when on, always with the player's name for screen readers. The header link carries the count. In the favourites table the best estimate of each column is green and bold.
- **Decision lab.** `web/scripts/lab-skin.css` is added when the lab is staged for this site. It changes colours, corners, type and decoration only; the lab's own source stays as it is.

## Dark page, menu and new pages (2026-12-25)

- **Two palettes, one set of names.** Light stays the default and the system preference is not followed. `:root[data-theme="dark"]` in `tokens.css` redefines the same tokens and nothing else, so components never ask which theme is on. Both palettes meet the contrast contract above. Print always uses the light one. `#121614` in `public/theme.js` repeats the dark `--bg` because it colours the browser toolbar before any stylesheet is read; `e2e/theme.spec.ts` checks that they match.
- **Menu.** `src/lib/nav.json` is the only list. Wide screens show every page; at 760px and below, the four marked `phone` stay in the bar and the rest open under 更多, which closes on Escape (focus returns to it), on a press outside and on choosing a page. Labels never wrap. `stage-decision-lab.mjs` writes the same list above the decision lab, which stays light.
- **Dates in headlines.** The data is frozen, so a headline about the race starts with the date it describes (「9 月 30 日當時」).
- **Dream duel.** The answer, then one bar split win / tie / loss, then the two line-ups side by side (folded on a phone). Side A is green, side B clay, a tie grey. Changing a player keeps the page still: the old figures become dashes until the new games finish.
- **Saved picture.** `lib/shareImage.ts` draws the answer, up to six figures and one chart on a 1080px canvas from the current theme's tokens. The chart is rendered again off screen at 440px so its text stays readable in a chat.
- **Player actions.** On a phone the page shows the main action, the favourite button and 更多; the rest sit inside it. Wider screens show all of them.
- **Matchup.** One hundred squares show how often each outcome happens; the bars beside them compare this plate appearance (bar) with the batter's usual (diamond) and the league (dashed line). Outcome colours: hit green, home run ink, walk navy, strikeout clay, other outs an outline.
- **Static front page.** The front page is in `index.html` before the script arrives and must be identical to the page React draws: `src/prerender.test.tsx` compares the words, `e2e/first-paint.spec.ts` the positions.

The source collection is MIT licensed. Token and component adaptations retain its notice in THIRD_PARTY_DESIGN_NOTICES.txt.
