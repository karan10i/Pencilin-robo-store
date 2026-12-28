# Pikauvent: a storage web app

People ask for access, the admin approves them or puts them on the waiting list, and customers keep and read
their Word and PDF documents in the browser.

## Run it on a Mac

Needed once: [Homebrew](https://brew.sh), then

    brew install python@3.13 node
    brew install --cask libreoffice      # optional: without it, Word files can't be shown

Settings: copy the example, open `.env` and fill in `ADMIN_EMAIL` and `ADMIN_PASSWORD`. The file stays on your computer.

    cp .env.example .env

Terminal 1, the backend:

    cd backend
    python3.13 -m venv .venv
    .venv/bin/pip install -r requirements-dev.txt
    .venv/bin/uvicorn app.main:app --reload --env-file ../.env

Terminal 2, the pages:

    cd frontend
    npm install
    npm run dev

Open http://localhost:5173. No mail is really sent: read them at http://localhost:5173/test-inbox. Files are kept in
`backend/data`, not encrypted, so use invented documents. If LibreOffice isn't found, run this in terminal 1 first:
`export PATH="$PATH:/Applications/LibreOffice.app/Contents/MacOS"`.

With Docker instead: `docker compose up --build`, then http://localhost:8000.

## Tests

    cd backend && .venv/bin/python -m pytest      # some need LibreOffice, and ffmpeg (brew install ffmpeg)
    cd frontend && npm run check

A trial that runs in the browser without a backend: `cd frontend && npm run build:demo`.

## How an API call travels

    api/routes/files.py     the address. Checks what was sent, uses ONE method of ONE service
      -> api/route.py       every call passes through here: the only try/except, and the log
      -> services/files.py  what the app does. Raises AppError(status, message) to refuse something
      -> storage/           files          (folder.py is mock, sftpgo.py is real)
         repositories/      the database
         previews/          Word to PDF, and other conversions
         mail/              the texts, and sending them

- Below `api/` nothing catches errors, it only raises them. One exception: a mail that fails is an answer, not an
  error (`mail/mailer.py`), because the decision before it is already saved. `explain()` in `api/route.py` turns each error into
  a status and a sentence. `finally` is used to close files.
- Only `api/` writes to the log: `logs/log.txt` is today, `logs/2026-12-27_log.txt` an earlier day. Seven
  earlier days are kept. Emails, passwords and the names of files are left out. Only the technical details
  of an unexpected error can hold one.
- Who is signed in is checked before the route runs, in `api/deps.py`.
- To add a call: a method in a service, then a route that uses it, then a line in `frontend/src/api/client.ts`.

## Where things are

    backend/app/
      main.py            puts the app together, and serves the built pages
      setup_sftpgo.py    run once on a server: gives the app its own storage login
      core/              settings, errors, keys and passwords, the log files
      api/ services/ repositories/ storage/ previews/ mail/      see above
    backend/samples/     the sample files of the mock storage
    backend/tests/
    frontend/src/
      main.tsx           starts the app, joins the routes of the three areas
      api/               every call to the backend, and its types
      public/            the public pages    \
      admin/             the dashboard        } pages/ use sections/, sections use components/
      client/            the customer's area /
        ClientLayout.tsx what is around each of its pages: Pile, Masthead (with Sidebar and TopBar)
      viewers/           one for each type of file. pdf/ is the reader for PDF and Word
      components/ui/     the smallest parts: Button, Text, Card... props.ts explains tone and size
      components/        parts made of those: Field, Dialog, Notice... And for the client area: Metric (one number as
                         a poster, use it for anything that is counted), Disc, CutLetters, Sticker
      stores/            the session, and the opened documents (in memory only)
      lib/               helpers without a look
      styles/            the two looks: brutal.css for the public pages and the dashboard, collage.css for the client
                         area. collage-paper.css and collage-hardware.css are parts of collage.css
    frontend/demo/       the trial without a backend

## How the data is protected

- Files: every customer has an own key, made from `ENCRYPTION_KEY`. SFTPGo encrypts each file with AES-256-GCM
  (or ChaCha20-Poly1305 on a processor without AES), so what is on the disk can't be read.
- No file has a public address. Each one goes through the API, which checks the session first.
- Sessions end after 10 minutes without activity. The browser keeps opened documents in memory only, and
  forgets them when the session ends.
- Passwords, sessions and mailed links are stored only as hashes.
- The accounts database (names, emails, use cases) is not encrypted by the app. Back it up encrypted.
- Word files are converted by LibreOffice without macros, network links or passwords in reach, one at a time and with
  limited time and memory. The readable PDF is kept in the temporary folder for about an hour.

## On a server

`deploy/build.sh` makes `pikauvent-app.sh`, one file with the whole app inside. Copy it to the server and run
`sudo bash pikauvent-app.sh`: it asks its questions and does everything below.
The storage and the nightly backups are set up by `deploy/pikauvent.sh`. The whole way, step by step: docs/install-on-vps.md.

After that, every merge into `main` puts the new version on the server by itself, once this is set up: docs/auto-deploy.md.

- `SITE_URL` with https, `STORAGE_MODE=sftpgo`, `ENCRYPTION_KEY`, the mail settings, and one worker only: running uploads
  and login limits live in the app's memory.
- SFTPGo needs `SFTPGO_COMMON__UPLOAD_MODE=1` (otherwise a "Replace" that is cut off loses the old file), and
  `SFTPGO_KMS__SECRETS__MASTER_KEY`. Then run `python -m app.setup_sftpgo` once.
- The temporary folder must be in memory (tmpfs), because readable previews lie there for a while.
- Visitors' addresses: nginx has to pass on the real one (behind Cloudflare: `CF-Connecting-IP`), and
  `FORWARDED_ALLOW_IPS` has to name nginx. Otherwise ten wrong passwords by one stranger stop everyone.

## What is mock, and where to replace it

| Mock | Replace in |
|---|---|
| Files | `STORAGE_MODE=sftpgo` |
| Mail | `SMTP_HOST` and the settings below it |
| Plan status, renewal date, prices | `backend/app/services/plan.py` |
| Ask AI answers (hidden: `frontend/src/features.ts`) | `backend/app/services/ask.py` |

Only Word and PDF files can be added for now. To open up more: `ALLOWED_TYPES` in `backend/app/core/config.py` and
`frontend/src/features.ts`.

The look of the client area is a Y2K collage: paper holds things, shiny hardware is what you press, a document is a disc
in a paper sleeve, and the numbers are flat posters. Its colours and fonts are at the top of `frontend/src/styles/collage.css`.
