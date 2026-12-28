# Put the app online on the VPS

The storage is already installed on your VPS. This guide adds the app, its address
`app.pikauvent.in`, and the nightly backups. Do the steps in order. If a step shows an
error, stop there and send Claude the output, without passwords or keys.

Replace `USER` with your login name on the VPS and `VPS-IP` with its IP address.

**What you'll have at the end:**

```
visitor -> Cloudflare -> nginx -> the app (port 8000) -> the storage (port 8080) -> encrypted files
```

Only nginx can be reached from the internet. The app and the storage listen inside the VPS only.

## 1. Set up the mail service

The app sends mails (sign-up check, application status), so it needs a mail service first.

1. Create an account at resend.com and add the domain `pikauvent.in`.
2. Resend shows some DNS records. Add each one in Cloudflare under **DNS**, set to **DNS only** where Cloudflare offers a choice.
3. Wait until Resend shows the domain as verified, then create an **API key** and keep it for step 4.

## 2. Add the address in Cloudflare

In Cloudflare, under **DNS**, add a record: type **A**, name **app**, the IPv4 address of your
VPS, proxy status **Proxied**. This makes `app.pikauvent.in` lead to your VPS through Cloudflare.

Check it on the VPS:

```
getent hosts app.pikauvent.in
```

This asks DNS where the name leads. It shows Cloudflare's addresses, not your VPS's. That is right,
because Cloudflare stands in front.

## 3. Copy the app to the VPS

Run this **on your Mac**, in the folder that holds `pikauvent-app.sh`:

```
scp pikauvent-app.sh USER@VPS-IP:~/
```

`scp` copies a file over your SSH login. The file is too big to paste into nano.

## 4. Install the app

On the VPS:

```
sudo bash ~/pikauvent-app.sh
```

It asks a few questions. Press Enter to take the answer shown in [brackets].

| Question | Answer |
|---|---|
| Address of the app | Enter, for `app.pikauvent.in` |
| Email and password | your own sign-in for the dashboard; choose a new password |
| Mail server, port, user name | Enter each time, for Resend |
| Password (API key) | the key from step 1 |
| Mails come from this address | Enter, for `no-reply@pikauvent.in` |
| Storage admin password | the one `pikauvent.sh` printed when you installed the storage |

Nothing shows while you type a password. Installing takes some minutes. Then check it:

```
systemctl status pikauvent-app
```

Look for `active (running)`, then press `q`.

## 5. Get the https certificate

```
sudo certbot certonly --nginx -d app.pikauvent.in --deploy-hook "systemctl reload nginx"
```

- `certonly` gets the certificate and leaves your nginx sites as they are.
- `--deploy-hook` makes nginx load each renewed certificate. Renewal is automatic, as for your other sites.

If certbot can't confirm the address, use a Cloudflare certificate instead: see the end of this guide.

## 6. Put the app at its address

```
sudo bash ~/pikauvent.sh web app.pikauvent.in
```

This adds one new nginx file, `/etc/nginx/conf.d/pikauvent-app.conf`. It checks the nginx setup
before loading it, and takes the file out again if nginx refuses it. Your website and blog
files are not changed.

Now open https://app.pikauvent.in in your browser.

- **"Set Cloudflare SSL/TLS to Full (strict)"**: Cloudflare talks to your VPS without encryption.
  In Cloudflare, add a **Configuration Rule** for the hostname `app.pikauvent.in` that sets SSL to
  **Full (strict)**. A rule changes only this address, not your website or blog.
- **Error 502**: the app isn't running. Go back to the check in step 4.
- **Error 403**: you reached the VPS without going through Cloudflare. Check that the record in step 2 is **Proxied**.

Then try the whole flow once with a second email address of yours: apply, confirm the mail, approve it in the
dashboard, sign in, and open a PDF and a Word file.

## 7. Turn on the backups

```
sudo bash ~/pikauvent.sh nightly /var/backups/pikauvent 9
```

This makes a backup now and then every night at 03:00 server time. The backups never use more than 9 GB and
always leave 5 GB of the disk free. Check them:

```
sudo find /var/backups/pikauvent -maxdepth 2
systemctl list-timers pikauvent-storage-backup.timer
```

The first command should show a dated folder with `files`, `state.tar.gpg` (storage logins) and
`app.tar.gpg` (the app's accounts). The second shows when the next backup runs.

If a night's backup fails, nothing tells you yet. Look now and then with:

```
systemctl status pikauvent-storage-backup
```

## 8. Keep a copy off the VPS

**The backups are on the same VPS as the files. If the VPS is lost, both are gone.** Before real
customers join, copy a backup to your Mac or pendrive regularly.

On the VPS, replace `DATE` with the newest dated folder. This needs as much free space as the backup is big:

```
sudo tar -cf ~/backup.tar -C /var/backups/pikauvent DATE
sudo chown $USER ~/backup.tar
```

On your Mac, then again on the VPS:

```
scp USER@VPS-IP:~/backup.tar .        # on the Mac
rm ~/backup.tar                       # on the VPS, to free the space
```

Customer files, logins and accounts in it are encrypted. Folder and file names can still be read, so keep it private.
**You need the encryption key to open it**, so store the key in a password manager, not beside the backup.

## Bringing a backup back

```
sudo bash ~/pikauvent.sh restore /var/backups/pikauvent/DATE
```

It asks before it changes anything, and sets the current files and accounts aside instead of deleting them.

## Moving to a bigger VPS or your SSD

1. On the new machine, install the storage (`sudo bash pikauvent.sh setup-vps`, or `setup` for a separate drive) and then the app (step 4).
2. Copy the newest backup there, as in step 8, and unpack it with `sudo tar -xf backup.tar -C /some/folder`.
3. Run `restore` on that dated folder. It asks for the encryption key of the old machine.
4. Point the DNS record of step 2 to the new machine and do steps 5 to 7 there.

## If certbot can't confirm the address

Cloudflare can redirect certbot's check to https before a certificate exists. Then use Cloudflare's own certificate:

1. In Cloudflare, open **SSL/TLS**, **Origin Server**, **Create Certificate**, with the hostname `app.pikauvent.in`.
2. Save the two texts it shows on the VPS. The private key is shown only once:

   ```
   sudo nano /etc/pikauvent/app.pikauvent.in.pem      # the certificate
   sudo nano /etc/pikauvent/app.pikauvent.in.key      # the private key
   ```

3. Go on with step 6. Cloudflare doesn't remind you before this certificate expires, so note the date.
