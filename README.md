<p align="center">
  <a href="https://riemann-hypothesis.science/?lang=en"><img src="docs/images/cover-en.jpg" width="100%" alt="The Critical Line · Riemann-Hypothesis.science — A 3D classroom for the Riemann hypothesis"></a>
</p>

<p align="center">
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="https://riemann-hypothesis.science/?lang=en"><strong>Website</strong></a> ·
  <a href="https://riemann-hypothesis.science/classroom.tar.gz"><strong>Download v0.4.1</strong></a> ·
  <a href="https://riemann-hypothesis.science/?lang=en#start">Upgrade</a> ·
  <a href="CHANGELOG.md">What’s new</a> ·
  <a href="classroom/SHA256SUMS">Checksums</a>
</p>

**Why does a staircase built from primes have steps at 4 and 9?** Both are powers of primes. In the classroom’s weighted count, 2, 4 and 8 each raise the staircase by the same amount, ln 2. Now try tracing those steps with waves.

*The Critical Line* is an interactive journey from prime numbers to the zeros of the Riemann zeta function. **The entire classroom runs offline in one HTML file**, including the opening story, 23 books and three short films.

## Start exploring

- **On your own** · [Download the classroom](https://riemann-hypothesis.science/classroom.tar.gz), unpack it and open `presentation.html` in your browser. No installation required. [Backup download](https://imjszhang.github.io/riemann-hypothesis.science/classroom.tar.gz)
- **With an AI assistant** · Paste the link below into Codex or another agent that can run commands on your computer. Reply “yes” to start in English or “好” for Chinese. If it only describes the project, ask it to set up the classroom locally.

```text
https://riemann-hypothesis.science/?lang=en
```

Every visit starts with the opening story. Choose **Skip** to explore freely. The first visit defaults to English. Switch between **EN** and **中文** without losing your place.

> **Already installed?** Choose [Copy upgrade prompt](https://riemann-hypothesis.science/?lang=en#start) and send it to your agent. Official installations of `0.2.0-alpha.1`, `.2`, `.3`, `0.3.0` and `0.4.0` can upgrade directly. Keep the same browser profile and preview address to see your saved work. [Backups and rollback](classroom/README.md)

## Inside the classroom

| Follow the waves | Ask about a blackboard |
| :--- | :--- |
| [![A slider controls the waves drawn over the prime staircase](docs/images/waves-en.jpg)](docs/images/waves-en.jpg) | [![Six blackboards and the glowing orb above the desk](docs/images/classroom-en.jpg)](docs/images/classroom-en.jpg) |
| Add one wave at a time, then compare the gaps between 100 lamps. Each lamp marks a zero. | **Click the orb** for a new question. **Click the bubble** to copy it, then paste it into your assistant’s chat. |
| **Read the source** | **Pause a film** |
| [![An open book explaining the 7/8 bound](docs/images/book-en.jpg)](docs/images/book-en.jpg) | [![A film frame about the rational numbers, with a question about the current shot](docs/images/film-en.jpg)](docs/images/film-en.jpg) |
| Open a book and follow the references. The orb suggests questions about the page you’re reading. | Switch the captions and narration in place. Copy a question about the current shot without interrupting playback. |

Copying a question sends nothing. Connect your agent to the local preview for page-aware answers, live controls and personal films. Your cards, films and audio cache stay on your computer. External sources require internet access.

## Explore the four floors

Enter the classroom and press **M** or select the model on the left. Choose one of six guided questions or explore a floor at your own pace. [Watch the 78-second tour](https://riemann-hypothesis.science/?lang=en#building) or [open the offline edition](https://github.com/imjszhang/riemann-hypothesis.science/releases/download/v0.4.1/presentation.html). Start the local preview for live Agent controls and source checks.

- **1F · Resume reading.** Check the newspaper stand for bookmarks, projects, observations and replies.
- **2F · Check a change.** The [frontier guide](http://127.0.0.1:4173/presentation.html?place=room&trail=latest&lang=en) leads from the source list to the observation log and an Agent brief. Public checks run on request.
- **3F · Try an experiment.** [Pick a point on the ζ relief](http://127.0.0.1:4173/presentation.html?place=room&trail=relief.2&lang=en). Explore its phase and magnitude, record the settings and repeat the calculation. Finite samples cannot settle RH.
- **4F · Review together.** [Connect a local Agent](http://127.0.0.1:4173/presentation.html?place=room&floor=4&station=brief&panel=connect&lang=en) and ask for a reading suggestion. Present your notes or a visiting seminar and collect follow-up questions for the Agent.

Links to stations assume a running preview on port `4173`. [Try the sample seminar](http://127.0.0.1:4173/presentation.html?place=room&floor=4&station=journal&panel=guest&lang=en) without preparing a file. See the [floor gallery and local checks](docs/reviews/2026-12-30-research-building/README.md), [building guide](presentation/README.en.md#explore-the-research-building) and [Agent controls](mcp/README.en.md).

On the 4F projector, switch between English and Chinese without losing your place. The sample slides, handout and citations for a new Agent draft follow the selected language. Imported materials and questions you type keep their original wording.

## Run from source

Use Node.js 22.13 or later. The preview has no npm dependencies.

```sh
git clone https://github.com/imjszhang/riemann-hypothesis.science.git
cd riemann-hypothesis.science
npm run preview
```

Open the address printed in the terminal. On the default port, jump to the [lamps](http://127.0.0.1:4173/presentation.html?place=lamps), the [classroom](http://127.0.0.1:4173/presentation.html?place=room) or the [2D view](http://127.0.0.1:4173/presentation.html?view=2d). Press Ctrl+C to stop the preview.

<details>
<summary><strong>Control the classroom from a second terminal</strong></summary>

The catalog works offline. The last three commands use the open preview. A [connected agent](mcp/README.en.md) can do the same things when you ask it to “switch to Chinese and keep my place” or “open the book about the 7/8 bound.”

```sh
npm run classroom -- books
npm run classroom -- search "零点" --lang en
npm run classroom -- language zh-CN
npm run classroom -- board 3
npm run classroom -- book archive:oai-family-003 --page 1
```

</details>

<details>
<summary><strong>Calculate the first five zero heights</strong></summary>

The [five experiments](research/starters/README.en.md) require Python 3.10+ with venv and pip. The [setup tool](research/starters/setup.md) reuses a compatible environment or downloads missing packages into an isolated one.

```sh
npm run classroom -- run zero_calculator --first 1 --last 5 --dps 15
```

Use the returned run ID in `npm run classroom -- verify <runId>` to check the files in `.local/experiments/` against their recorded hashes.

</details>

<details>
<summary><strong>Build, test and contribute</strong></summary>

```sh
npm ci
npm run validate
npm test
npm run presentation:build
```

The standalone page is written to `.local/build/presentation.html`. The [website](website/README.md) uses a separately verified [classroom release](classroom/README.md). Editing the site leaves that archive untouched.

[Contributing](CONTRIBUTING.en.md) · [Project goals](PROJECT.en.md) · [Roadmap](ROADMAP.en.md) · [Work log](STATUS.md) · [Historical archive](docs/archive/open-science/README.md)

</details>

## How to read the evidence

The 100 lamps represent a precomputed sample. The calculator uses `mpmath.zetazero` to find zeros on the critical line. A finite sample cannot rule out zeros elsewhere or prove a zero-free theorem.

The [claim register](research/CLAIMS.en.md) distinguishes OpenAI/math Family 003’s claim for the **open** half-plane `Re(s) > 7/8` from Alpöge’s work on the full Riemann hypothesis, external checks of that work and the Family 384 claim about number fields. Each entry links to its sources and describes what was checked.

[Classroom guide](presentation/README.en.md) · [Agent and CLI](mcp/README.en.md) · [Research guide](research/README.en.md) · [Library index](presentation/library-map.en.md)

---

Independently maintained. Original code and documentation are licensed under [Apache-2.0](LICENSE). See [NOTICE](NOTICE), [Three.js](presentation/assets/Three-LICENSE.txt) and [Plot CJK](research/starters/fonts/OFL.txt) for third-party credits and terms.
