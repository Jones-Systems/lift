# Your first server

For one Linux computer with systemd. It sets up sign-in, sign-in email, account deletion, starter plans and daily backups.
[README.md](README.md) explains every setting; this page is only the order to do things in.

**You need first**

- **Decide** the address people's phones will use, who may sign up, and how long to keep backups. This page keeps them 30 days.
- **Account:** a Postmark or Resend account that may send from your address.
- **Administrator:** Node 24 or later, and something that gives the computer an `https://` address and passes requests on
  to `127.0.0.1:8766`, such as a web server or Tailscale. The server itself answers only on that computer.
- **Home folder:** its path may not lead through a link. `echo ~` and `realpath ~` must print the same. If they don't, sign
  in again after an administrator has made the real path your home folder.

**Leave unset:** `FORM_USAGE_LIMITS`. This server has no coach to limit yet, and a person who has used up their messages
would get no safety reply to a warning such as chest pain.

## 1. Build

```sh
git clone https://github.com/Jones-Systems/lift.git ~/lift-source
cd ~/lift-source/services/api
npm ci
npm run build:server
```

Run everything below in that same folder.

## 2. Write the settings

This makes a private file with a new secret. It refuses to replace a file that is already there.

```sh
(umask 077; set -C; mkdir -p ~/lift; cat > ~/lift/server.env <<EOF
FORM_BASE_URL='https://lift.example.com'
FORM_REGISTRATION='{"mode":"allowlist","emails":["you@example.com"]}'
FORM_CREDENTIAL_MAIL='{"provider":"postmark","apiKey":"YOUR-SERVER-TOKEN","from":"lift@example.com"}'
FORM_STARTER_FIRST_PLAN='true'
FORM_TRUSTED_PROXY='{"addresses":["127.0.0.1"]}'
FORM_ACCOUNT_DELETION='{"ledgerPath":"$HOME/lift/ledger/closed.sqlite"}'
FORM_DATABASE_PATH='$HOME/lift/data/form.sqlite'
BETTER_AUTH_SECRET='$(openssl rand -hex 32)'
EOF
)
```

Open `~/lift/server.env` and change the first three lines: the address, everyone who may sign up, and the mail account.
Keep the quotes. `FORM_TRUSTED_PROXY` is right when the web server runs on the same computer and writes the visitor's
address itself. Without it, everyone shares one limit on sign-in attempts. Keep a copy of this file somewhere safe: a new
secret signs everyone out.

## 3. Set up account deletion, then check

```sh
(set -a; . ~/lift/server.env; node dist/src/cli.js --set-up-account-deletion --first-time && node dist/src/cli.js --check-config)
```

The last line printed must say `"valid":true`, and `true` for `credentialMailConfigured`, `accountDeletionConfigured` and
`starterPlanEnabled`. A misspelled setting name does nothing, and gets a line that starts with `Warning:`. The check makes
the server's own checks on the settings, the database and the ledger, so it fails until the set-up is done. It does not
notice a port that another program uses. You can run it again at any time, also while the server runs.

`--first-time` is only for accounts that never had deletion on. Turning it on cannot be undone: see
[Account deletion](README.md#account-deletion).

## 4. Start it, now and after every restart of the computer

```sh
mkdir -p ~/.config/systemd/user
cat > ~/.config/systemd/user/lift.service <<EOF
[Unit]
Description=Lift server
StartLimitIntervalSec=300
StartLimitBurst=5

[Service]
WorkingDirectory=$(pwd)
EnvironmentFile=$HOME/lift/server.env
ExecStart=$(command -v node) dist/src/cli.js
UMask=0077
Restart=on-failure
RestartSec=5
TimeoutStopSec=15
NoNewPrivileges=true

[Install]
WantedBy=default.target
EOF
systemctl --user daemon-reload
systemctl --user enable --now lift
loginctl enable-linger
```

`enable-linger` may ask for an administrator. Without it the server stops when you sign out. Ask the server whether it
works, first on this computer and then at its `https://` address:

```sh
curl --silent --show-error --fail --retry 10 --retry-connrefused http://127.0.0.1:8766/health
```

`journalctl --user -u lift` shows `Form is ready on http://127.0.0.1:8766`, or why it did not start. It also has a line
`Account deletion ledger … lists … closed accounts`, at every start and after each deletion. Keep the newest one on another
computer: you need its ID and number if the ledger's records here are ever lost.

## 5. Back up every day

```sh
(umask 077; cat > ~/lift/backup.sh <<EOF
#!/bin/sh
set -eu
. ~/lift/server.env
cd "$(pwd)"
"$(command -v node)" dist/src/storage-cli.js backup "\$FORM_DATABASE_PATH" ~/lift/backups/\$(date +%Y-%m-%d-%H%M%S) ~/lift/ledger/closed.sqlite
find ~/lift/backups -mindepth 1 -maxdepth 1 -type d -mtime +30 -exec rm -rf {} +
EOF
chmod 700 ~/lift/backup.sh)
cat > ~/.config/systemd/user/lift-backup.service <<EOF
[Service]
Type=oneshot
ExecStart=$HOME/lift/backup.sh
EOF
cat > ~/.config/systemd/user/lift-backup.timer <<EOF
[Timer]
OnCalendar=daily
Persistent=true

[Install]
WantedBy=timers.target
EOF
systemctl --user daemon-reload
systemctl --user enable --now lift-backup.timer
~/lift/backup.sh
```

The last line makes the first backup and must print `"verified":true`. Each backup is a new folder in `~/lift/backups` with
the database, `database.sqlite`, and a copy of the ledger, `ledger/closed-accounts.sqlite`. The script removes every folder
there that is older than 30 days, so keep nothing else in it. A backup cut short by a power cut leaves a hidden folder there
whose name starts with `.unfinished-`. It holds everyone's data too: remove it, or the script does after 30 days.

**Decide** where a second computer keeps copies of `~/lift/backups` and `server.env`. They hold everyone's data unencrypted.

## 6. Try it yourself

Sign up in the app, make a starter plan, log a workout, ask for a password reset and check that the email arrives, then
delete that account. The app must be built for this server with `EXPO_PUBLIC_FORM_API_URL` set to its address and
`EXPO_PUBLIC_FORM_NEW_PLAN=1`; see [BUILD.md](../../BUILD.md#release-configuration). People cannot export their data yet.

## Putting a backup back

This uses the newest backup with **today's** ledger, so accounts deleted since then are deleted again. It makes a new
folder and changes `FORM_DATABASE_PATH` in `server.env` to the database in it.

```sh
systemctl --user stop lift
(. ~/lift/server.env
backup=$(ls -d ~/lift/backups/*/ | tail -n 1)
new=~/lift/restored-$(date +%Y-%m-%d-%H%M%S)
node dist/src/storage-cli.js restore "${backup}database.sqlite" "$new" ~/lift/ledger/closed.sqlite --previous "$FORM_DATABASE_PATH" &&
sed -i "s|^FORM_DATABASE_PATH=.*|FORM_DATABASE_PATH='$new/database.sqlite'|" ~/lift/server.env)
```

It must print `"verified":true`. If it prints only a reason, nothing was changed. When the old database is lost or cannot be
read, put `--previous-gone` in place of `--previous "$FORM_DATABASE_PATH"`. A line that starts with `Not checked` means that
accounts people deleted could be open again: compare the ledger ID and number in it with the newest ledger line you kept. If
the ID differs or the number is lower, do not start the server, and see [Restoring a backup](README.md#restoring-a-backup).
Otherwise start it:

```sh
systemctl --user start lift
```

The old database stays where it was. It holds personal data, so remove it when you no longer need it, and never run a server
on it again. For another computer or a lost ledger, see [Restoring a backup](README.md#restoring-a-backup).

## Updating

Make a backup, stop the server, get the new source, run `npm ci` and `npm run build:server`, and start it. When a version
changes the database, it first saves copies in a folder `backups` beside the database, such as `~/lift/data/backups`. Turning
account deletion on for a database that is already in use needs free disk space of about 12 times its size. Remove those
copies once the new version works: they still hold people who later delete their account, and the daily clean-up does not
touch them.
