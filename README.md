# Nana Knit

Nana knits you one sweater out of everything you are avoiding. The later it gets, the uglier it gets.

Every deadline is a band of the sweater, the six most urgent at a time. More than two weeks away: quiet wool. Two or three days: orange and pompoms. Tomorrow: neon and lights. Late: tinsel and a hole with loose threads. When something is done she mends it with a gold star. When the whole sweater passes 80 out of 100, the room gives up too.

## How it works
1. **She reads.** Letters in one Box folder (text, PDF, photographed pages) and issues in one GitHub repository, through Sprites connectors. There are no keys for them in this code or on the Sprite. PDFs and photos are read on the Sprite itself with `pdftotext` and `tesseract`.
2. **A model finds the dates.** For each date it must quote the letter. If the quote is not in the letter, or does not name that date, the date is not knitted and she tells you she was not sure.
3. **Plain code decides how bad it is.** Days left, holes and the ugliness score are not left to the model.
4. **The model designs.** It picks a picture for each row, or draws its own small chart (checked before use), and writes Nana's remarks.
5. **She tries to help, step by step.** The model chooses which letters to open and what to offer, in at most 7 steps and 3 offers. It can offer a draft, or offer to mark something as done, but only by quoting another letter it has opened, such as a receipt. The code checks that those words are really there; you see the quote and judge whether it proves anything.
6. **You say yes or no.** Only after a yes does she save a draft (which you can edit first; a note in Box, or a comment on the issue, which everyone who can see the issue can read) or put something away (the letter moves to a folder called Mended once nothing else in it is open, or the issue is closed). She sends no messages to anyone else and deletes nothing.

**While you sleep, she sleeps.** The Sprite pauses when nobody visits, and her memory stays on its disk. A changed GitHub issue can wake her through a signed webhook at `/api/github`, so that change is knitted before you look. New letters and passing days wait until you open the page. When you come back she says how long she dozed and what changed.

## Settings
| Name | What |
|---|---|
| `NANA_BOX_FOLDER` | Box folder id |
| `NANA_GITHUB_REPO` | `owner/name`. A due date is the milestone's, or a line `due: 2026-12-31` |
| `NANA_MODEL` | model name behind the OpenRouter connector. Without it she only understands lines with `due: 2026-12-31`, and her remarks are fixed sentences |
| `NANA_BOX_BASE`, `NANA_GITHUB_BASE`, `NANA_MODEL_BASE` | the connector addresses, such as `http://sprite.internal/v1/gateway/box/<connection id>`. `curl http://sprite.internal/v1/gateway/list` on the Sprite shows yours. For OpenRouter add `/v1` |
| `NANA_MODEL_MS` | how long to wait for the model, in milliseconds (90000 by default; give a small model on the Sprite more) |
| `NANA_DAY_FIRST` | `1` if 1/7/2027 means 1 July |
| `NANA_KEY` | a word only you know. Open the page once with `#key=...`. Without the key a visitor sees nothing. If you set none, Nana makes one and prints the address |
| `NANA_SHOW` | `1` lets everyone look, but not press. For made-up letters only |
| `NANA_HOOK_SECRET` | the secret of the GitHub webhook, optional |
| `NANA_BOX_UPLOAD` | the address for Box uploads, if it needs its own connector |
| `NANA_TZ` | time zone, `America/Chicago` by default |

On the Sprite: install the readers with `sudo apt-get install poppler-utils tesseract-ocr`, allow the Sprite to use each connector, and register `npm start` as a Sprite service so she comes back after a restart.

`npm start` runs her, `npm test` tests her. No packages to install. A finished letter can also be marked by hand: rename it so it starts with "done". To try her with made-up letters and no accounts, see the top of `tools/pretend-gateway.js`.

## Made with
Nana is a 3D puppet made in Blender from a puppet kit that existed before Hack-mas; Nana herself, her film, the sweater and all of this code were made during it. Handwriting: Kalam, SIL Open Font License.
