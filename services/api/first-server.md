# Your first server

Use this guide on one Linux computer with systemd to set up email sign-up codes, password sign-in, password reset and email change codes,
account deletion, starter plans and daily backups. See [Runtime configuration](README.md#runtime-configuration) for all settings.

**You need first**

- **Decide** the address people's phones will use, who may sign up, and how long to keep backups. This page keeps them 30 days.
- Get a Postmark or Resend account that may send from your address.
- Ask an administrator for Git, Node 24 or later with npm, OpenSSL, curl and an HTTPS proxy that forwards requests
  to `127.0.0.1:8766`. The API itself listens only on this computer.
- Use the same unprivileged Linux user throughout. The home folder must have a real path with no symbolic links.
  Check that `echo ~` and `realpath ~` print the same path. Use a local disk that supports hard links.

**Leave `FORM_RUNTIME_MODULES` and `FORM_USAGE_LIMITS` unset.** The server refuses to combine runtime modules
with `FORM_ACCOUNT_DELETION`. The local coach works without usage limits. This setup has no external coaching provider.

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
(umask 077; set -eC; mkdir -p ~/lift; secret=$(openssl rand -hex 32); cat > ~/lift/server.env <<EOF
FORM_BASE_URL='https://lift.example.com'
FORM_REGISTRATION='{"mode":"allowlist","emails":["you@example.com"]}'
FORM_CREDENTIAL_MAIL='{"provider":"postmark","apiKey":"YOUR-SERVER-TOKEN","from":"lift@example.com"}'
FORM_STARTER_FIRST_PLAN='true'
FORM_TRUSTED_PROXY='{"addresses":["127.0.0.1"]}'
FORM_ACCOUNT_DELETION='{"ledgerPath":"$HOME/lift/ledger/closed.sqlite"}'
FORM_DATABASE_PATH='$HOME/lift/data/form.sqlite'
BETTER_AUTH_SECRET='$secret'
EOF
)
```

Open `~/lift/server.env` and change the first three lines. Use your exact HTTPS origin without a path, 1 to 100
allowed email addresses, and the mail provider (`postmark` or `resend`), key and verified sender address. Keep the
quotes. Only the server user should be able to read or edit this file. Keep a safe copy because a new secret signs
everyone out.

The example trusts connections from `127.0.0.1`. The proxy must overwrite `X-Forwarded-For` or append the visitor's
IP address itself. The server reads the last address. Without a valid address, visitors share the proxy's sign-in limit.

## 3. Set up account deletion, then check

```sh
(set -ea; . ~/lift/server.env; node dist/src/cli.js --set-up-account-deletion --first-time && node dist/src/cli.js --check-config)
```

Look for `"valid":true`, `"registration":"allowlist"` and `true` for `credentialMailConfigured`, `accountDeletionConfigured`,
`trustedProxyConfigured` and `starterPlanEnabled`. Both `runtimeModulesConfigured` and `usageLimitsConfigured` should
be `false`. Unknown `FORM_` names produce a `Warning:` and have no effect. Fix any warnings before starting.

The check tests the settings, database, ledger and listen address. It fails until the ledger is set up. It does
not check whether the port is free or send email. To repeat just the check, even while the server runs, use
`(set -ea; . ~/lift/server.env; node dist/src/cli.js --check-config)`.

`--first-time` is only for accounts that never had deletion on. Set-up creates the ledger in its own private
folder and records its ID beside the database. Keep the setting and both files. The next start upgrades the
database permanently. See [Account deletion](README.md#account-deletion) for recovery.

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

`enable-linger` may ask for an administrator. It lets the service run without a login. Check the server locally,
then repeat the request using your HTTPS origin followed by `/health`. Expect `"status":"ok"` and `"service":"form-api"`.

```sh
curl --silent --show-error --fail --retry 10 --retry-connrefused http://127.0.0.1:8766/health
```

`journalctl --user -u lift` shows `Form is ready on http://127.0.0.1:8766`, or why it did not start. It also has a line
`Account deletion ledger … lists … closed accounts` at every start and after each deletion. Keep the newest line and
a fresh copy of the ledger on another computer. You need the ID and count to check a recovered ledger.

## 5. Back up every day

```sh
(umask 077; cat > ~/lift/backup.sh <<EOF
#!/bin/sh
set -eu
. ~/lift/server.env
cd "$(pwd)"
node="$(command -v node)"
stamp=\$("\$node" -p 'new Date().toISOString().replaceAll(":", "-")')
"\$node" dist/src/storage-cli.js backup "\$FORM_DATABASE_PATH" ~/lift/backups/\$stamp-\$\$ ~/lift/ledger/closed.sqlite
find ~/lift/backups -mindepth 1 -maxdepth 1 -type d -mtime +29 -exec rm -rf {} +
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

The last line makes the first backup and must print `"verified":true`. Each folder in `~/lift/backups` is named for
the UTC time and process ID so two runs in the same second can both finish. A completed backup contains
the database, `database.sqlite`, and a copy of the ledger, `ledger/closed-accounts.sqlite`. The script removes every folder
there at least 30 days old, so keep nothing else in it. A power cut can leave a hidden folder there whose name starts
with `.unfinished-`. It can hold everyone's data too. Let the script remove it after 30 days.

**Decide** where a second computer keeps copies of `~/lift/backups` and `server.env`. They hold everyone's data unencrypted.

## 6. Try it yourself

Build the app with `EXPO_PUBLIC_FORM_API_URL` set to the HTTPS origin. Set `EXPO_PUBLIC_FORM_NEW_PLAN=1` to show
**New plan from your details** on Today. See [BUILD.md](../../BUILD.md#release-configuration).
Sign up with an allowed test address, make a starter plan, log a workout and sign out. Use **Forgot password?**
and check that the email arrives. Sign back in and delete that test account from Settings.

This command-line setup enables deletion for eligible password accounts and leaves account export off. A server
created in code can enable both with `publicStagedLifecycleEnabled` and `accountDeletion`. The CLI has no export switch.

## Putting a backup back

Use the newest backup with **today's** ledger. On startup the server reapplies account closures recorded since that
backup. The following commands stop the server, restore into a new folder and change `FORM_DATABASE_PATH` in
`server.env`. If the previous database is lost or unreadable, replace `--previous "$FORM_DATABASE_PATH"` with
`--previous-gone` before running them.

```sh
(set -eu
systemctl --user stop lift
. ~/lift/server.env
backup=$(ls -d ~/lift/backups/*/ | tail -n 1)
test -n "$backup"
new=~/lift/restored-$(date +%Y-%m-%d-%H%M%S)
node dist/src/storage-cli.js restore "${backup}database.sqlite" "$new" ~/lift/ledger/closed.sqlite --previous "$FORM_DATABASE_PATH"
tmp=$(mktemp ~/lift/server.env.XXXXXX)
trap 'rm -f "$tmp"' EXIT
grep -v '^FORM_DATABASE_PATH=' ~/lift/server.env > "$tmp"
printf "FORM_DATABASE_PATH='%s/database.sqlite'\n" "$new" >> "$tmp"
mv "$tmp" ~/lift/server.env)
```

Require `"verified":true` and check that `FORM_DATABASE_PATH` matches the printed `database` path. If any command
failed, leave the server stopped. A line that starts with `Not checked` means the previous database or its note could
not confirm the ledger. Compare the ID and count with the newest ledger line you kept. If you cannot compare them,
the ID differs or the count is lower, **do not start the server**. See [Restoring a backup](README.md#restoring-a-backup).
Once the checks pass, start it again.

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
