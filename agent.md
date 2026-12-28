# Run The Critical Line on the user's computer

The Critical Line is an interactive classroom about the Riemann hypothesis. Use the user's language throughout. If they asked for local setup, run the steps on their computer and start the tour at board 2. If you only have a remote shell, say so and offer to continue in a local agent session.

## Get the classroom

Check `node --version` and `npm --version`. The preview and CLI need Node.js 22.13 or later. Skip `npm ci` and Python for this first visit. If Node is missing or too old, use an available compatible runtime or ask before installing system software.

Source: https://github.com/imjszhang/riemann-hypothesis.science · classroom v0.2.0-alpha.1.

Download the [classroom source](./classroom.tar.gz) from the same directory as this guide. This is a runnable subset, including the local CLI, skill and MCP server. Use this exact bundle for the tour.

Verify the downloaded bytes before extraction. If the SHA-256 differs, refresh the guide and retry once. Stop if it still differs.

SHA-256: `5a9f80fe4bf9d38f6e144cb8c6806169f4bdf259661f05785df7c9ad165efd77`

Reuse a matching local copy if available. Otherwise extract into a new project directory the user can keep. Preserve existing projects, edits and personal files. Run the following commands at the project root, alongside `package.json`.

## Start the preview

For English, run the command below. For Simplified Chinese, replace `en` with `zh-CN`.

```sh
npm run preview -- --lang en
```

Keep this process running. Read the printed preview URL ending in `presentation.html?lang=…`. The port can change if 4173 is busy. Append `&place=room` and open that link in the user's browser. If you cannot open it, give them the link and wait for the classroom to connect.

## Check live control

Use a second terminal in the same project. In every command below, replace `http://127.0.0.1:4173` with the printed URL's actual origin, including the port and excluding the path.

1. Run `node scripts/classroom-cli.mjs state --bridge-url http://127.0.0.1:4173`. Wait for `connectedClients` to be positive and `lastState.language` to match the selected language. Commands reach all tabs on this preview. Use one classroom tab for the check.
2. Run `node scripts/classroom-cli.mjs board 2 --bridge-url http://127.0.0.1:4173`. Check that `ok` is true and `result.focusedBoard.slot` is 2.
3. Repeat the state command. Confirm a connected client and `lastState.focusedBoard.slot` equal to 2. If verification fails, check the port and the open tab, then retry. Report any remaining issue separately from server startup.

## Begin the first lesson

On board 2, point out the critical strip between 0 and 1. Ask which vertical line is halfway across. Explain that the Riemann hypothesis places every nontrivial zero of the zeta function on that line, at real part 1/2. Offer to compare the first three lamps next. A finite sample illustrates the question but cannot prove a claim about every zero.

Give the user the project location, working link and verified result. Leave the preview running for them. To stop it, press Ctrl+C in its terminal. To restart, run the same preview command in that folder and use the newly printed URL.

For further tours see `.agents/skills/riemann-classroom/SKILL.md`. The CLI works on its own. For optional MCP integration see `mcp/README.en.md` or `mcp/README.md` in Chinese.
