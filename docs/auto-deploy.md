# Automatic deploys from GitHub

After this one-time setup, every merge into `main` puts the new version on the server. No more `scp`.

```
merge into main -> GitHub tests and builds the app -> sends it to the server over SSH -> the server swaps it in
```

If a test fails, nothing is sent. If the new version doesn't start, the server brings the old one back
and the run on GitHub turns red. The app is away for a few seconds during a swap. Settings, keys, customers' files,
nginx and your other sites are not touched.

## Set it up

The app must already be installed (docs/install-on-vps.md).

**1. On the server**, go to your copy of the repository and get the newest version:

```
cd ~/Pencilin-robo-store && git pull
```

**2. On the server**, turn on automatic deploys:

```
sudo bash deploy/auto-deploy.sh
```

This makes a separate login for GitHub that can do one thing: send a new version of the app. It asks for the server's
public address; press Enter if the one in [brackets] is right. Use the real address of the server, not `app.pikauvent.in`,
because Cloudflare doesn't let SSH through. Then it shows a text between two lines.

**3. On GitHub**, save that text as a secret: open the repository, then **Settings**, **Secrets and variables**,
**Actions**, **New repository secret**. Name: `DEPLOY_ACCESS`. Secret: everything between the two lines, without the lines.
The text holds a key, so paste it only there.

**4. Try it**: open **Actions**, **Check and deploy**, **Run workflow**. It takes a few minutes. Open the run and look at
the job **deploy**: the last lines should say `Done. The new version is running.`

## Good to know

- **Go back to an older version**: on GitHub, open the pull request that broke something and press **Revert**, then merge that.
- **A new setting** (for example a key for a new service): add it on the server *before* the merge with
  `sudo nano /etc/pikauvent/app.env`, one line like `NAME='value'`. The deploy restarts the app, which then reads it.
- **The deploy failed**: the run on GitHub says at which step. The app's own log stays on the server, because
  everyone can read the runs of a public repository: `sudo journalctl -u pikauvent-app -n 80 --no-pager`
- **"Changed, but not updated on the server"**: a deploy brings the app, not the scripts in `deploy/`. After `git pull` on the server:
  - `update.sh` or `auto-deploy.sh` changed: do steps 2 and 3 again.
  - `install.sh` changed: make a new installer with `deploy/build.sh` and run it, as in docs/install-on-vps.md.
  - `pikauvent.sh` changed: use the new one the next time you need it.
- **New Python packages** go into `backend/requirements.txt` as `name==1.2.3`. The server refuses anything else.
- **An update was cut off**, for example because the server restarted in the middle: the next deploy says so and changes nothing. The old
  version and a copy of the accounts are in `/opt/pikauvent-app/old`. First check that the app opens and works:
  - It works: delete the copy with `sudo rm -r /opt/pikauvent-app/old`, then run the deploy again.
  - It doesn't: ask Claude before deleting anything.
- **A new key**: do steps 2 and 3 again. The old key stops working at once.
- **Turn it off**: `sudo bash deploy/auto-deploy.sh off`. The app keeps running.

Whoever can merge into `main`, or has the key, can change the running app, and the app can read customers' files. So protect your GitHub account
with two-factor login, and merge only what you have looked at.
