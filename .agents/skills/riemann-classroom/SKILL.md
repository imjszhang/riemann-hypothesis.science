---
name: riemann-classroom
description: >-
  Guides collaborative research inside the riemann-hypothesis.science 3D classroom
  via the riemann-hypothesis-classroom MCP server or the companion local CLI.
  Use when inspecting what the user is viewing in the classroom, navigating boards,
  shelf books, rear-wall cinema, or iPad dashboard, switching between English and
  Simplified Chinese, running allowlisted Python
  numerical scripts, or pinning evidence-bound research cards to the iPad feed.
---

# Riemann Classroom Collaboration

Use this skill to work alongside the user inside the `riemann-hypothesis.science` 3D classroom instead of responding in isolated plain text.

## 1. Entry Routing (MCP First, CLI Fallback)

- **If the `riemann-hypothesis-classroom` MCP tools are connected**, prefer calling them directly (`classroom_get_state`, `classroom_set_language`, `classroom_go`, `classroom_focus_board`, `classroom_open_book`, `classroom_cinema`, `classroom_ipad`, `research_search`, `research_read`, `research_run_script`, `board_manage`, `cinema_publish_film`, `cinema_manage_films`).
- **If the MCP server is not mounted in this session**, use the companion CLI from the repository root (zero config, shares the same backend logic):
  `node scripts/classroom-cli.mjs <command>` (or `npm run classroom -- <command>`).
  - Offline commands (`books`, `search`, `read`, `run`) work without a running server.
  - Live classroom commands (`state`, `language`, `go`, `board`, `book`, `cinema`, `ipad`, `pin`, `board-cards`) talk to the localhost SSE bridge started by `npm run preview` (override with `--bridge-url` or `RIEMANN_BRIDGE_URL`).

### Switching languages

- For “切到中文” call `classroom_set_language` with `{"lang":"zh-CN"}`. For “switch to English” use `{"lang":"en"}`. CLI equivalents are `node scripts/classroom-cli.mjs language zh-CN` and `node scripts/classroom-cli.mjs language en`. English is the first-visit default. Leave the current language alone unless the user asks for a change.
- Switch in place. Keep the current scene, book, page and film. Check `ok` and `result.language`, then verify `connectedClients` and `lastState.language` via `classroom_get_state` or `language` with no argument. The bridge broadcasts to all tabs served by this instance. An acknowledgement confirms one responding tab. A disconnected client or stale state alone cannot confirm a change.
- For a film-only request use `classroom_cinema` with `lang` or `cinema --lang zh|en`. Check `cinema.narrationLanguage` for the actual track. Personal films can fall back to their original language.
- Offline `books`, `search`, `read` and `run` support `--lang en|zh-CN`. Pass `lastState.language` explicitly as `lang` to `research_search`, `research_read` and `research_run_script` for guided reading. Otherwise MCP uses the request's `_meta.locale`, then English. These calls leave the live view unchanged. Search accepts both languages.
- Preserve the user's original card or film text. Specify the film's `language` for the original narration. Check any alternate track against its source before adding it. When a switch returns `no-connected-classroom`, offer the returned language-specific `previewUrl` and verify the connected state before reporting success.

## 2. Collaborative Guidance Loop

1. **Check the user's current view first**: Call `classroom_get_state` / `state` before explaining ambiguous references like "this page" or "this shot".
2. **Sync the 3D scene while explaining**:
   - North-wall boards (`1`–`6`, `0` overview): `classroom_focus_board` / `board <0-6>`
     (`1=1859`, `2=Critical Strip`, `3=Family 003`, `4=Alpöge`, `5=Family 384`, `6=Verification ≠ Proof`).
   - East-wall 23-book shelf & double-page reader: `classroom_open_book` / `book <bookId> --page N --chapter TEXT`.
   - Rear white-wall 3D cinema: `classroom_cinema` / `cinema --film sb:family-384 --shot 3 --pause`.
   - Desk-corner pure dashboard iPad (`home` / `feed`): `classroom_ipad` / `ipad --open --view feed`.
3. **If no browser is connected yet** (`no-connected-classroom`), tell the user the `previewUrl` (or suggest `npm run preview`) and continue answering from `research_search` / `research_read` / `research_run_script`.

## 3. Real Computation & Dashboard Pinning

- Prefer running the 5 allowlisted local Python scripts (`zero_calculator`, `zero_spacing`, `zeta_value`, `explore_prime_waves`, `explore_critical_strip_map`) via `research_run_script` / `run` rather than guessing numerical values.
- Pin **meaningful, structured findings** (not chat spam) onto the iPad `动态` dashboard via `board_manage(op="pin")` or `pin`:
  - Include `title`, `kind` (`experiment` | `check` | `note` | `paper` | `comparison`), concise `summary`, up to 8 `metrics` (`label=value`), `source`, and `evidenceStatus`.

## 4. On-Demand Code-Video Director (Publish & Auto-Play in Cinema)

When the user asks to turn a question, proof route, or experiment into a short video inside the classroom:

1. **Gather real facts first**: Call `research_search` / `research_read` and/or `research_run_script` (`run`) so every number, date, and source reference is grounded.
2. **Compose a 5–7 shot JSON film** (pure HTML 1080p dark-curtain Canvas engine, zero MP4 overhead):
   - Open with `title-card` (eyebrow, big headline, question subtitle).
   - Build 3–5 middle shots using the best visual templates: `formula-spotlight`, `number-line-region`, `zeros-on-line`, `prime-staircase-waves`, `spacing-gue`, `claim-scope-compare`, `proof-relations`, `timeline`.
   - Close with `takeaway-card` (3 numbered points + explicit `boundary` disclaimer).
   - Keep each shot 5–10 seconds, clear `title` + `kicker` + concise `narration`. Set the film’s `language` to `en` or `zh` for this track. Add `narrationZh` or `narrationEn` for the other track when provided.
3. **Publish and auto-play on the rear-wall cinema** (stored locally under `.local/user-films/`, never committed to Git):
   - MCP: `cinema_publish_film({ film, autoplay: true })`
   - CLI: `node scripts/classroom-cli.mjs film publish --file <path.json>`
   - Manage later via `cinema_manage_films` (`list`, `pin`, `unpin`, `rename`, `remove`, `prune`, `clear`) or CLI (`film list|pin|unpin|rename|export|import|prune|remove|clear`).
   - Do **not** write exported `*.film.json` files into tracked repository directories; `.gitignore` ignores both `.local/` and `*.film.json`, and `npm run validate` enforces this.

## 5. Scientific Honesty Guardrails

- **Separate attributions strictly**:
  - **OpenAI/math Family 003** (`2026-09-30`): claims zero-free half-plane `Re(s) > 7/8` (excluding the `7/8` line itself), separate from full RH.
  - **Levent Alpöge** (`2026-11-20` / `11-25` shorter proof): full RH Lean proof with Lean FRO / Mathlib joint statement and MIT verification records.
  - **OpenAI/math Family 384** (`2026-12-12`): ERH preprint and author declaration; no independent external check recorded in this archive.
- **Keep computation boundaries explicit**:
  - Finite zero calculations (and `mpmath.zetazero`, which searches on `Re(s) = 1/2`) illustrate behavior only and **never prove RH or `7/8`**.
  - Do not mix up external checks, author declarations, preprints, and local numerical runs.
- **Respect repository scope**: do not resurface removed legacy `N20/N40` project-case cards in reader-facing dashboard pins.

## 6. Quick CLI Cheatsheet

```bash
node scripts/classroom-cli.mjs books
node scripts/classroom-cli.mjs search Alpöge
node scripts/classroom-cli.mjs read archive:alpoge-rh
node scripts/classroom-cli.mjs state
node scripts/classroom-cli.mjs board 4
node scripts/classroom-cli.mjs book archive:alpoge-rh --page 3
node scripts/classroom-cli.mjs cinema --film sb:family-384 --shot 3 --pause
node scripts/classroom-cli.mjs film publish --file /tmp/my-film.json
node scripts/classroom-cli.mjs film list
node scripts/classroom-cli.mjs film pin custom:my-film
node scripts/classroom-cli.mjs film rename custom:my-film --label "短标签"
node scripts/classroom-cli.mjs film export custom:my-film
node scripts/classroom-cli.mjs film prune
node scripts/classroom-cli.mjs pin --title "标题" --kind check --summary "摘要" --metric 范围=1-100 --evidence "有限数值实验"
node scripts/classroom-cli.mjs board-cards list
```

For MCP server setup and full tool schemas, see [mcp/README.md](../../../mcp/README.md).
