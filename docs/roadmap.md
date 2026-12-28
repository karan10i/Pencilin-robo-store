# What comes next

## 1. Go live

- [ ] Resend: add the domain, create an API key, choose the sender address
- [ ] Cloudflare: the `app` address, SSL mode Full (strict)
- [ ] Run the installer on the server, then turn on the nightly encrypted backups
- [ ] Automatic deploys from GitHub: docs/auto-deploy.md
- [ ] Try it in Safari, Firefox and on a real phone (only Chrome has been tested)
- [ ] A copy of the backups away from the server, and a copy of the encryption key in a safe place

## 2. Reading (asked for on 28 December 2026)

In the owner's words: "there should also be a reader mode when you open any note, pdf, docs, or others. and track up your
progress so also have a tracker of days when you have been reading and also make it custom that if I come and I change to
maybe that ykw that there's a doc I need to work on everyday so I can make a target to track up the time for that"

- [ ] Reader mode without distractions, for every type of document
- [ ] Reading progress for each document. Today only the last page is remembered, in the browser (`viewers/pdf/lastPage.ts`)
- [ ] A calendar of the days someone has been reading
- [ ] A daily time target for a chosen document, with the time spent counted against it

Ideas for building it: a `reading` table (customer, path, day, seconds, page), one service, and `components/Metric` for the numbers.
`stores/activity.ts` already knows whether someone is active, so time only counts while they really read. Renaming or moving
a document has to move its history along.

## 3. Editing (asked for on 28 December 2026)

"I should be able to edit files in the application and should intake the changes at instant. for the docs which are editable."

- [ ] Notes and text: the editor exists (`client/pages/NotePage.tsx`, switched off in `src/features.ts`). It needs saving by itself, and
      must keep the last good version if saving fails
- [ ] Word files. The options:

| | On our server (2 cores, 3.8 GB, shared) | Keeps the formatting | Licence |
|---|---|---|---|
| [SuperDoc](https://github.com/superdoc-dev/superdoc), runs in the browser | needs nothing | edits the Word file itself | AGPL, or a paid licence |
| Collabora Online (LibreOffice) | about 1 GB, plus 50 to 100 MB for each person | small shifts in complex files | open source |
| ONLYOFFICE Docs | its Docker version asks for 4 GB: too much here | works with Word's own format | AGPL |

Suggestion: try SuperDoc first, because it needs nothing from the server and documents stay between the browser and our API. To decide before
that: with the AGPL, customers of the service must be able to get the source code of the app. If that isn't wanted, buy the licence, or use
Collabora on a larger server. Memory figures: [comparison by SSD Nodes](https://www.ssdnodes.com/learn/onlyoffice-vs-collabora-self-hosted),
not measured by us.

## 4. Later

- [ ] More file types: photos, notes, audio, video and Excel are built but switched off (`src/features.ts`, `ALLOWED_TYPES`)
- [ ] Plans of 4, 8, 20, 50, 75 and 100 GB, with prices and payment
- [ ] Unpaid accounts: a notice, then after 6 months their files are sent to them and deleted
- [ ] An assistant that answers questions about someone's own files (`services/ask.py` gives sample answers), by subscription
- [ ] Moving the storage to a larger server or to SSDs
- [ ] A mobile app
