# Pikauvent

A paid document-storage service: people ask for access, the admin approves them or puts them on a waiting list,
customers upload and read Word and PDF files. README.md explains how it runs and how it is built. What comes next
is in docs/roadmap.md.

## Commands

    cd backend && .venv/bin/python -m pytest                 all backend tests (mock storage)
    cd backend && .venv/bin/uvicorn app.main:app --reload --env-file ../.env
    cd frontend && npm run dev                               http://localhost:5173
    cd frontend && npm run check && npm run build            types, then the built pages
    cd frontend && npm run build:demo                        the trial that runs without a backend
    deploy/build.sh                                          makes pikauvent-app.sh, the installer for the server
    deploy/auto-deploy.sh                                    on the server, once: lets GitHub deploy. See docs/auto-deploy.md
    deploy/pikauvent.sh                                      storage, nginx address, backups and restore on the server

A merge into `main` tests the app and puts it live (`.github/workflows/deploy.yml`, then `deploy/update.sh` on the server).

## Rules of the owner

Backend
- Each API route calls exactly one method of one service. Who is signed in is checked before, in `api/deps.py`.
- try/except only in the API layer, around the service call: `api/route.py` does it for every route, and `api/responses.py` for
  files that are already being sent. Services, storage, repositories and previews only raise. `finally` is fine for closing.
  A test checks this.
- The logger is used only in the API layer. `logs/log.txt` is today, earlier days are `YYYY-MM-DD_log.txt`, seven are kept.
  Never log emails, passwords, links or file names.
- Good abstraction, but nothing more complicated than needed. Layers: api -> services -> storage, repositories, previews, mail.

Frontend
- Small reusable components, made into bigger ones, made into sections, made into pages. Folders are never named atoms,
  molecules or organisms: they are `components/ui`, `components`, `<area>/sections`, `<area>/pages`. Imports only point down that list.
- Components take their colour, text size, card style and so on as props (`tone`, `size`...: see `components/ui/props.ts`). Look
  for an existing component before you write a new one.
- The code has to be easy to follow from page to page.

Looks
- Public pages and dashboard: neo-brutalism (`styles/brutal.css`, class `.brutal`).
- Client area: a mix of Y2K and a full collage scrapbook (`styles/collage*.css`, class `.collage`). Paper holds things, chrome and gel is
  what one presses, a document is a disc in a paper sleeve. Numbers are brutalist-maximalist cards: `components/Metric`.
- The reader stays calm: people read there for a long time.

Security
- Signed out after 10 minutes without activity. Requests a page makes by itself send `X-Background` and don't count.
- Opened documents are kept only in memory (Zustand, `stores/documents.ts`) and are forgotten when the session ends. Never write document
  contents to localStorage, IndexedDB or a browser cache. API answers are `private, no-store`.
- No file or bucket gets a public address. Every file goes through the API.
- Files are encrypted by SFTPGo with one key per customer, made from `ENCRYPTION_KEY`. Losing that key loses every file.
- Mails only acknowledge and tell the status. No mail goes to the admin about new requests: they are in the `leads` table and on
  the dashboard. No password is ever mailed, only a link that works once.
- Never commit .env files, keys, logs or customers' data.

Working style
- The owner is learning: explain commands, give them one at a time, and use plain words.
- The owner likes work to be split between agents, one that checks everything works, and one that reviews the code.

## Easy to get wrong

- SFTPGo replaces the target of a move without asking and reads `\` as `/`. `storage/base.py` guards against both.
- SFTPGo must run with `SFTPGO_COMMON__UPLOAD_MODE=1`, or a cut-off "Replace" loses the old file.
- A deploy changes only `backend/` and `pages`. A new setting needs a default in `core/config.py`, or a line in
  `/etc/pikauvent/app.env` on the server before the merge. A change to `deploy/` has to be run on the server by hand.
- The log of a deploy on GitHub is public. `deploy/update.sh` must never print the app's log, settings or names.
- One uvicorn worker only: running uploads and login limits are kept in memory.
- Mock storage and real storage differ. Before a release, run the tests on a real SFTPGo too: see `backend/tests/conftest.py`.
- Cloudflare refuses requests over 100 MB, so `MAX_UPLOAD_MB` is 95.
- The types in `frontend/src/api/types.ts` are written by hand to match the services.
- `frontend/demo/` imitates the backend's rules. Change them in both places.
- On the server, `pikauvent` is the name of the owner's own sites. Ours are `pikauvent-app` and `pikauvent-storage`: never touch the others.
