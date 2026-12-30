# The Critical Line · 临界线

## When someone shares just the link

If the user only shared the homepage or this guide, offer local setup and wait for an answer. A link alone does not authorize downloading or installing the classroom. If the user asked a question, answer it. If they requested an upgrade, follow **Upgrade an existing classroom** below.

In a new chat with only the plain URL or `?lang=en`, ask in English.

> The Critical Line is a 3D classroom for exploring the Riemann hypothesis with AI. Would you like me to set it up on this computer and start the tour?

For `?lang=zh-CN` alone, ask in Chinese.

> 「临界线」是一间和 AI 一起探索黎曼猜想的 3D 教室。要我在这台电脑上安装教室，带你开始探索吗？

Use the first available language signal each time you reply, including after the user confirms.

1. The user's explicit language preference for this task.
2. The language of their latest conversational text in this chat. A URL alone carries no conversational language. Ignore the language of tool results, workspace files, app menus and translated web pages.
3. The `lang` parameter of the link the user shared (`en` or `zh-CN`). Keep the original hint when following links to the guide or archive.
4. English when none of these signals is available.

After a clear “好” or “yes”, proceed without asking again. For example, a plain URL followed by “好” starts the Chinese classroom (`zh-CN`). A Chinese link followed by “yes” starts English (`en`). An explicit request like “Please use English” takes priority over either example. If the user declines, stop. For other languages, explain the available interface languages and guide them in their own language.

If the user already requested setup, continue directly. If you only have a remote shell, explain that local setup requires an agent on their computer. If you find an existing installation, keep its data in place and check whether the user wants to resume or upgrade it before making changes.

## Get the classroom

Check `node --version` and `npm --version`. The preview and CLI need Node.js 22.13 or later. Skip `npm ci` and Python for this first visit. If Node is missing or too old, use an available compatible runtime or ask before installing system software.

Classroom v0.4.1 · [Project source](https://github.com/imjszhang/riemann-hypothesis.science)

Download the [classroom package](./classroom.tar.gz) from the same directory as this guide. It includes the local CLI, skill and MCP server. Use this exact release for the tour.

Verify the downloaded bytes before extraction. If the SHA-256 differs, refresh the guide and retry once. Stop if it still differs.

SHA-256: `fcfebcb72267901d5b77905b7721cad12965b08d358c3fbaa24686f5f1a5065c`

If the official download at `https://riemann-hypothesis.science/classroom.tar.gz` times out, stalls or returns a server error, discard any partial file and try the [GitHub Pages backup](https://imjszhang.github.io/riemann-hypothesis.science/classroom.tar.gz) once. Verify it against the same SHA-256 above and stop on a mismatch. The [backup homepage](https://imjszhang.github.io/riemann-hypothesis.science/) and [backup guide](https://imjszhang.github.io/riemann-hypothesis.science/agent.md) are also available independently.

For a first installation, extract the verified archive into a new, empty folder such as `critical-line` in the user's workspace. Preserve existing files. Go to **Start the preview** below and run the commands beside `package.json`.

## Upgrade an existing classroom


Upgrade only at the user's request. Supported source versions for an unmodified, unpacked classroom are 0.2.0-alpha.1, 0.2.0-alpha.2, 0.2.0-alpha.3, 0.3.0, 0.4.0. The target is 0.4.1. A verified installation of the target version is already current. For a standalone HTML file, a Git checkout, modified program files, an unknown version or conflicting data, stop and report the situation. Do not replace the installation or send personal files anywhere.

1. Identify the existing installation using the current workspace, preview process or configured MCP path. Resolve ambiguity with the user. Record its absolute path, the browser profile and the exact previous preview origin (protocol, hostname and port). Preserve the MCP configuration, launch directory, Python and voice settings. Resolve a relative `RIEMANN_USER_FILMS_DIR` against the previous server’s working directory. Reuse its absolute location on restart. If the data location is unclear, stop. Keep external folders in place. Do not print secrets, card text, film contents or raw bridge responses.
2. In a private temporary folder **outside** the installation, download [upgrade.mjs](./upgrade.mjs) as a file. Verify its SHA-256 against `e1a16d4720f863e1d769cac53b7fd4adf60473456142c9918b5bc6b33ad0384b` before running it. Use the verified package from **Get the classroom** above for the upgrade. Stop on any mismatch. Never extract over an existing installation. The helper uses Node.js 22.13+ and system tar.
3. Run the check from that temporary folder. Replace each bracketed argument with the actual value. For `current`, keep the running classroom and stop here. Only `ready` can proceed. The check reads program files without changing them.

```sh
node upgrade.mjs check --dir "<absolute-installation-directory>"
```

4. Save work. Close the classroom tabs and stop only this installation’s preview, MCP server and other writers. Back up external data separately before opening it. Compare counts locally from `.local/research-board.json` and the film index at `.local/user-films/index.json` or the configured location. Do not start a server to count files. It can trigger migration of a legacy film library. If an index is damaged, or missing alongside an existing library, stop and preserve the original for review. Do not proceed if the original port is unknown or an unrelated process occupies it. Allow space for a second copy, including personal data, local research environments and cached dependencies. Wait for any ongoing experiment or dependency installation to finish. Do not use film import, prune or reset.

```sh
node upgrade.mjs apply --dir "<absolute-installation-directory>" --archive "<absolute-path-to-classroom.tar.gz>" --port <original-port>
```

5. Require `upgraded` and record the returned `backup` path. Keep the original tree there along with its sibling `upgrade.json` receipt. Keep a copy of this guide and the verified helper for rollback. Restart from the **same installation directory** using the original environment, for example `node scripts/local-presentation.mjs --serve --no-build --port <original-port>`. For a short-lived shell, adapt the detached launch below with these same arguments. Verify the actual port before opening anything. If it changed, stop the new service and resolve the conflict.
6. Open the original origin plus `/presentation.html?story=0` in the same browser profile. Leave out `lang` to respect the saved preference unless the reader asks for a different language. Local storage holds the dossier, question, followed topics and preferences. A different port, host, profile or file URL can hide them. Never clear browser storage. Export any reading notes you need to keep before switching versions. Save any pending suggestions and finish editing drafts first.
7. Verify the served page and `node scripts/status.mjs --validate` both report the target version. Restart the MCP client if used. Check the bridge with the original port, compare the card and film counts and confirm the reader's stored items are visible. Summarize the result, URL and backup path. If browser access is unavailable, clearly identify what remains unverified. Keep both copies until the user accepts the result.

If the previous program cannot display new observations, Agent briefs or linked replies after rollback, leave those files intact. Reopen them after upgrading again. A development preview with a familiar version number can have different program files. If verification rejects it, preserve the entire folder and suggest a separate installation in an empty directory.

If validation fails, stop the affected processes and keep the backup. To roll back, use the same verified helper and the exact backup returned by `apply`. It restores the previous program alongside the **current** user files, including new work. Restart on the original port and check again. After an interruption, check the sibling `.<installation-name>.upgrade-lock/recovery.json` for the original, backup and staging paths. Do not remove a lock while a process may still be running. If the installation path is missing, verify the backup and restore it to that vacant path before retrying. If both trees exist, keep both until their identity and data are confirmed.

```sh
node upgrade.mjs rollback --dir "<absolute-installation-directory>" --backup "<returned-backup-directory>" --port <original-port>
```


## Start the preview

The preview is local to this computer. For a **short-lived agent command** such as Codex exec, launch it independently so it can survive the end of the turn. Set the final argument to `zh-CN` for Chinese or `en` for English. This starts one Node process and prints its PID and log path. It does not configure startup at login.

```sh
node -e "const fs=require('node:fs'),log='.local/preview-'+Date.now()+'.log';fs.mkdirSync('.local',{recursive:true});const fd=fs.openSync(log,'wx'),p=require('node:child_process').spawn(process.execPath,['scripts/local-presentation.mjs','--serve','--lang',process.argv[1]],{detached:true,windowsHide:true,stdio:['ignore',fd,fd]});p.unref();console.log(p.pid,log)" en
```

If using a persistent terminal instead, keep `npm run preview -- --lang en` running there, replacing `en` with `zh-CN` for Chinese.

Read the actual URL from the log or terminal. The port can change if 4173 is busy. Append `&story=0` to the printed address so even returning readers start at the prologue. For example, use `presentation.html?lang=en&story=0` or `presentation.html?lang=zh-CN&story=0` on that origin. Verify the full link in a separate command and open it in the user’s browser. Let the reader choose **Skip**. If you cannot open the link, share it and wait for the classroom to connect.

## Check the connection

Use a second terminal in the same project. In every command below, replace `http://127.0.0.1:4173` with the printed URL's actual origin, including the port and excluding the path.

1. Run `node scripts/classroom-cli.mjs state --bridge-url http://127.0.0.1:4173`. Wait for `connectedClients` to be positive and `lastState.language` to match the selected language. Untargeted navigation reaches all tabs on this preview. Use one classroom tab for the check. When addressing one of several readers, obtain the current page’s `viewer` from **Ask an Agent → Connect**. Use `--viewer` for navigation and ask for a fresh address after reload.
2. Check `lastState.story.active` and `lastState.story.scene`. The prologue is scene 0. If the reader has moved on or skipped the story, leave their view as it is. If the connection fails, check the port and the open tab, then retry. Report any remaining issue separately from server startup.

## Begin the first lesson

Let the opening play. When the reader wants to visit the second board, run `node scripts/classroom-cli.mjs board 2 --bridge-url http://127.0.0.1:4173` using the actual origin. Verify `result.focusedBoard.slot` is 2 and run `state` again to confirm it in `lastState.focusedBoard.slot`. Point out the critical strip between 0 and 1. Ask which vertical line is halfway across. Explain that the Riemann hypothesis places every nontrivial zero of the zeta function on that line, at real part 1/2. A finite sample illustrates the question but cannot prove a claim about every zero.

Give the user the project location, working link and verified result. Leave the preview running for them. For a background preview, report the PID and how to stop that specific process after checking it still serves this preview. For a terminal preview use Ctrl+C. To restart, run the same preview command in that folder and append `&story=0` to the newly printed URL.

## Explore the research building

Once in the classroom, press **M** or choose the model on the left. To list the six guided questions offline, run `node scripts/classroom-cli.mjs guide list --lang en` or substitute `zh-CN`. On a live preview, `guide relief --step 2` takes the reader to a point on the ζ surface. Use the actual bridge URL and the reader’s chosen page. The MCP equivalents are `classroom_guide` and `classroom_building`.

Open the newsstand to resume work. On 2F, distinguish saved observations from a fresh check of public sources. Run checks only when requested and report the timestamp and any failures. On 3F, verify saved experiments by run ID. On 4F, a reader can present notes and share a reviewed brief with a local Agent. Read only the shared task the reader selected. Sharing a task does not launch a model or schedule further checks.

The website has separate [English](./?lang=en#building) and [Chinese](./?lang=zh-CN#building) screen recordings. The player can switch languages at the same point. On the 4F projector, changing language updates the sample slides, handout and source material in a new draft. Keep the reader’s own questions and imported material in their original language.

When verifying an experiment with the current classroom, request the reader’s language using `verify <runId> --lang en` or `--lang zh-CN`. Treat `limits` as the original wording and `limitsLanguage` as its language when available. Use `localizedLimits` for an identified built-in explanation. If it is null, keep the original and identify any interpretation you add. File verification alone cannot establish mathematical correctness.

For further tours see `.agents/skills/riemann-classroom/SKILL.md`. The CLI works on its own. For optional MCP integration see `mcp/README.en.md` or `mcp/README.md` in Chinese.
