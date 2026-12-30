# For Public AI

The code behind https://for-public-ai.lamidetlm.com, the page I made to apply for the Public AI Research Engineer job. This is not an official Public AI project.

![The chat. Under the answer's model name, a label says who ran it and in which country.](docs/page.webp)

## What is on the page

- A chat where every answer says which model wrote it, who hosts it, and in which country when that is public. With "Swiss only" on, it says no rather than send a question abroad.
- A race between two routers when a host breaks: Public AI's LiteLLM settings on one side, the same settings with my fix on the other.
- Eight patches for [chat.publicai.co](https://github.com/forpublicai/chat.publicai.co), each with its numbers and its limits.
- [The rules my coding agents read first](RULES.md).

## What is real and what is not

- The answers are real. They come from Public AI's API, recorded on December 30, 2026, and play back at their real speed. ALIA's were recorded with its thinking turned off.
- The router in the race is the real LiteLLM 1.108.35. The two hosts behind it are fake: see `server/fake_hosts.py`.
- I tried the patches on my own copies. None of them has run on Public AI's servers.

## Run it

You need Node 22 and Python 3.12.

```sh
(cd web && npm ci && npm run build)
(cd kiosk && npm ci && npm run build)
cd server && pip install -r requirements.txt && uvicorn app:app --port 8001
```

Then open http://localhost:8001. For live answers, set `DEMO_LIVE=1` and `PUBLICAI_API_KEY` before you start the server.

With Docker, after the two builds:

```sh
docker build -t for-public-ai . && docker run -p 8001:8001 for-public-ai
```

## Folders

| Folder | What it holds |
| --- | --- |
| `server` | The chat, the race and the limits. Python, Starlette. |
| `web` | The page. Svelte, TypeScript. |
| `kiosk` | A small open source voice that runs in the browser. Add `?voice` to the address to hear it. |
| `patches` | The patches, and the pages that explain them. |

## Tests

```sh
(cd web && npm run check && npm run test)
cd server && pip install pytest && python -m pytest
```

## Licence

MIT, see [LICENSE](LICENSE). The patches change Public AI's code, which is MIT too, Copyright (c) 2025 Public AI Inference Utility.

The voice, its dictionaries and the font keep their own licences: `kiosk/LICENSES.txt` and `web/src/fonts/OFL.txt`. `kiosk/src/face.js` can also show a MeshLite avatar. That is my company's product, it is not open source and it is not in this repo.
