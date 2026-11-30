# Always-on dev site (edoras, over Tailscale)

Production is GitHub Pages from `main` (https://lyre.apayne.org). Separately,
the home server **edoras** runs the latest `dev` branch so changes can be tried
from any device on the tailnet before they reach `main`.

| | |
|---|---|
| HTTP | `http://edoras:8934` (Tailscale MagicDNS) |
| HTTPS | `https://edoras.tailf22cba.ts.net:8443` (tailnet only; needed for Google Drive sign-in) |
| Checkout | `~/lyre-dev` on edoras (a plain `git clone` of this repo, on `dev`) |
| Server | `lyre-dev.service` — `python3 devserver.py 8934` |
| Updates | `lyre-dev-update.timer` — `git pull --ff-only origin dev` every minute; no restart needed |

Nothing is exposed to the public internet (no `tailscale funnel`).

## Setup (once)

```bash
git clone https://github.com/apayne97/lyre-public.git ~/lyre-dev
git -C ~/lyre-dev checkout dev
mkdir -p ~/.config/systemd/user
cp ~/lyre-dev/deploy/lyre-dev*.service ~/lyre-dev/deploy/lyre-dev-update.timer ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now lyre-dev.service lyre-dev-update.timer
loginctl enable-linger $USER                 # keep running when logged out
tailscale serve --bg --https=8443 8934       # optional: HTTPS on the tailnet
```

Until the unit files reach `dev`, copy them from wherever they are merged.
Pick a port nothing else uses (`ss -ltn`); edoras already uses 4444 (todo),
4455 (quotes) and 443 (`tailscale serve` for todo).

## Operate

```bash
systemctl --user restart lyre-dev.service    # restart
systemctl --user stop lyre-dev.service lyre-dev-update.timer   # stop it all
journalctl --user -u lyre-dev.service -f     # server log
journalctl --user -u lyre-dev-update.service # update log (failed pulls show here)
tailscale serve --https=8443 off             # remove the HTTPS front
```

## Google Drive sign-in

Add `https://edoras.tailf22cba.ts.net:8443` under **Authorised JavaScript
origins** on the OAuth client in the Google Cloud console. Plain
`http://edoras:8934` can't be used for Drive sign-in (not HTTPS).

## Notes

- The server runs with `LYRE_READONLY=1`: Save/Delete to "this server" are
  refused (403), because `songs-data.txt` is **tracked** in this repo and a
  save would dirty the checkout and block the `git pull --ff-only` update.
  To save songs from this site, connect Google Drive or a local file (Chrome,
  Edge or Brave on desktop: the file can be anywhere on your own computer,
  e.g. `songs-data.txt` in a checkout on your Mac). Existing units need
  `systemctl --user daemon-reload && systemctl --user restart lyre-dev.service`
  after the unit file changes.
- If someone edits files in `~/lyre-dev` by hand, the pull may start failing;
  keep the clone clean.
