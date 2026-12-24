# Uzi Server Control

The Terminal game's four player servers, **Made in Heaven**, **Epitaph**, **C-Moon** and **Holy Diver**, run on a local Kubernetes cluster in Docker Desktop. Each server is pinned to its own kubelet (node). **Uzi Server Control** runs inside the Terminal, in the same CRT and font. It shows each kubelet and server, and every connected player with IP, MAC and ping. It can stop and start servers and kick players. Only the admin, **darkxwolf17**, can see or run it.

The Terminal's accounts live in the cluster too. The gate keeps them in a SQLite database on a persistent volume, with salted scrypt password hashes.

```
 Terminal.html ─ log in / register ─────┐                ┌─ Made in Heaven  (node desktop-control-plane)
   run cyn.bat [server]   (any player)  ├─ localhost:7070 ┤─ Epitaph         (node desktop-worker)
   run uzi.bat            (admin only)  ┘  port-forward   ├─ C-Moon          (node desktop-worker2)
                                            → uzi-gate     └─ Holy Diver      (node desktop-worker3)
                                              └ /data/uzi.db (accounts, volume uzi-data)
 Terminal on the web site ─ players only ─ Tailscale Funnel (https) ─ localhost:7071 ─ the gate's public door
```

The gate has two doors. **7070** is for this PC only and is the only one that takes admin actions. **7071** is the public door: players only, with limits. Tailscale Funnel serves 7071 to the internet, and only while the admin password is set.

## Needs

- Docker Desktop with Kubernetes on, kind mode with **4 nodes** (context `docker-desktop`)
- the `node:22-alpine` image. The pods run plain Node, and the code ships in a ConfigMap, so there is no image build and no npm. The database is Node's built-in `node:sqlite`.
- the site served as usual (`npm run dev`, port 5173)
- for play over the internet only: Tailscale, installed and signed in, with HTTPS and Funnel turned on for this machine in its admin console

## Run it

From a real terminal, in the project folder:

```powershell
uzi\uzi.cmd admin-password   # set darkxwolf17's password: asked twice, hidden; only its hash is stored
uzi\uzi.cmd up               # pin servers to nodes, deploy, start the port-forward watchdog, open the Funnel
uzi\uzi.cmd up -Local        # the same, with the Funnel closed: this PC only
uzi\uzi.cmd status           # nodes, pods, watchdog, gate health, admin password, Funnel
uzi\uzi.cmd open             # open the Terminal in the browser
uzi\uzi.cmd stop             # close the Funnel and stop the port-forward: logins and joins are refused (offline)
uzi\uzi.cmd down             # asks first, then deletes the uzi namespace with the accounts database, and removes the node labels
```

`up` is safe to run again. It restarts the pods only when their code (`uzi/pods/*`) or the manifest changed. The accounts survive restarts and `up`. Only `down` deletes them; `down -Yes` skips the question.

`admin-password` needs the cluster up (run `up -Local` first on a new database). It ends the admin's open sessions.

## Playing over the internet

1. Install Tailscale from tailscale.com and sign in. In its admin console, turn on HTTPS and Funnel, and give this machine a name (it becomes part of the public address).
2. `uzi\uzi.cmd admin-password`, then `uzi\uzi.cmd up`. It prints the public address, `https://<machine>.<tailnet>.ts.net`.
3. Put that address in `src/uzi/public-gate.js` (`PUBLIC_GATE`), add the web site's address to `UZI_SITES` in `uzi/k8s/uzi.yaml`, run `up` again, and redeploy the site.

`up` keeps the Funnel closed while the admin password is not set, and says so. The game is online only while this PC, Docker and Tailscale run. Funnel has a bandwidth cap.

## Logging in

After the boot, the Terminal shows **LOG IN** and **REGISTER**. Pick one with the arrow keys and Enter, or tap it. Esc goes back to the menu.

- **Register** asks for a name, a password, and the password again. A name is 3-24 letters, digits, `.`, `_` or `-`. A password is 8-128 characters. Names that differ only in case count as the same name. New accounts are players.
- **darkxwolf17** is the one admin, created when the database is first made, with no password until `uzi admin-password` sets one. Its password is stored only as a hash. The admin logs in only on this PC; the public door answers **ACCESS DENIED · this account logs in only on the PC that runs the cluster**.
- Three wrong passwords close the fields for 5 s. The gate also locks a name for 30 s after five wrong passwords.
- A login lasts 12 h, for this browser tab only (the token is kept in `sessionStorage`). `logout` ends it at the gate too.
- Logging in needs the gate. If nothing answers, the Terminal says **ACCOUNTS OFFLINE** and why. On this PC it asks for `uzi up`. On the web site it uses the public address in `src/uzi/public-gate.js`; while that is empty, nobody can log in there.

## In the Terminal

| command | who | what it does |
|---|---|---|
| `run cyn.bat` | anyone | joins the server the gate picks (fewest players, then lowest ping) |
| `run cyn.bat epitaph` | anyone | joins Epitaph; `made-in-heaven`, `c-moon`, `holy-diver`, or any 3+ letter start of a name |
| `servers` | anyone | the four servers, their state, players and kubelet |
| `run uzi.bat` | admin | opens Uzi Server Control inside the Terminal |
| `whoami` | anyone | your name and role |

For anyone but the admin, `uzi.bat` does not exist: `ls` leaves it out, and `run`, `cat` or `open` answer "No such file".

Up and Down go back through the last 50 commands of this login.

When a player is connected, the game shows **connected to &lt;server&gt;** in gold at the top right. Otherwise it shows **offline**. Each player joins under their own account name.

## Uzi Server Control

It takes over the Terminal screen, with no page change. On the left (or on top, on a narrow screen) is the cluster in 3D, drawn in characters: the gate in the middle, a tower per server, and an orb per player. On the right are the servers, the players of the picked server, and the gate's log.

| key | does |
|---|---|
| ↑ ↓, Home, End | pick a server, or a player |
| Tab | between the servers and the picked server's players |
| S, then S again | stop the picked server, or start it if it is stopped |
| K, then K again | kick the picked player |
| Esc | cancel a pending S or K; otherwise close, back to the prompt |

Rows and the words along the bottom can be tapped. The screen reader log reads out each pick and result.

## When a join is refused

- **offline**: nothing answers on `localhost:7070` (`uzi up` not run, or `uzi stop`)
- **the kubelet is not Ready**: no node is Ready, or the chosen server's own node is not Ready
- **stopped**: the server was stopped in Uzi Server Control
- **full**: 16 players
- **your session has ended**: the login expired or was logged out; log in again

If the link drops (missed heartbeats, the server or its kubelet goes down), the game says so and keeps retrying. A kick drops that session and the game stops retrying. Running `cyn.bat` again joins anew.

## Where the numbers come from

- **IP and MAC**: what the server side sees. Players reach the gate through a localhost `kubectl port-forward`, so the pod sees `127.0.0.1`. Each player is therefore this PC, and the list shows this PC's adapter IP and MAC. `uzi up` reads them from the default-route adapter and stores them in ConfigMap `uzi-host`. Without that ConfigMap the list says `127.0.0.1` and no MAC. A player on the public door shows the address Tailscale passes on (`X-Forwarded-For`), and the MAC as "not visible": a MAC never crosses the internet.
- **Ping**: measured, never made up. It is the player's own heartbeat round trip to the gate plus the gate's probe of the server. A player shows "measuring…" until the first round trip comes back.
- **Kubelet state**: each node's `Ready` condition from the Kubernetes API.

## Safety

- The gate decides who may do what. Joining needs a logged-in account. The cluster state, kick, and stop/start need the admin's login. Hiding `uzi.bat` in the Terminal is only a courtesy on top.
- Passwords are hashed with scrypt (N=16384, r=8, p=1, a 16-byte random salt each) and compared in constant time. An unknown name takes as long to check as a wrong password. Session tokens are 32 random bytes; the database keeps only their SHA-256.
- The port-forward listens on localhost only. Door 7070 answers only localhost pages (CORS).
- The public door (7071) serves only register, login, logout, me, health, servers, join, beat and leave. The cluster state, kick and stop/start answer `local-only` there, even with the admin's token, and the admin cannot log in there.
- Its limits: 10 logins a minute per address; 3 new accounts a day per address and 50 a day in all; requests of 4 KB at most; 10 s to send one. Only localhost pages and the sites in `UZI_SITES` may call it.
- `?gate=` on the Terminal is accepted only for a localhost URL or the public address.
- The pods run as non-root with a read-only root filesystem and no capabilities; only the gate's `/data` volume is writable. The gate's service account can read nodes, pods and deployments, and can scale only in namespace `uzi`.

## Known issue in this cluster

In this Docker Desktop cluster, `kube-proxy` crash-loops on all four nodes ("NodeIPs changed", IPv4 → IPv4+IPv6). That makes Service ClusterIPs unreliable. The gate therefore reaches each server by its pod IP, read from the API, and does not depend on kube-proxy. Restarting Kubernetes from Docker Desktop's settings may clear it. Uzi Server Control does not touch kube-proxy.

The control plane also stalls now and then (the API answers slowly for a few seconds). The gate keeps the last good answer for 15 s, and Uzi Server Control says "API slow" meanwhile.

## Tests

- Browser: `tests/hub/index.html` (Terminal and Uzi files among the rest).
- Gate (accounts and roles), inside the same image:

```powershell
docker run --rm --pull=never -v "${PWD}/uzi:/uzi:ro" node:22-alpine sh -c "node --disable-warning=ExperimentalWarning --test /uzi/tests/*.test.mjs"
```

## Files

| file | role |
|---|---|
| `uzi/uzi.ps1`, `uzi/uzi.cmd` | the `up / stop / down / status / open / admin-password` commands, and the Funnel |
| `uzi/k8s/uzi.yaml` | namespace, RBAC, the accounts volume, gate and four server Deployments and Services |
| `uzi/pods/gate.js` | gate on :7070 and :7071: accounts, reads the API, probes servers, admits players |
| `uzi/pods/doors.js`, `uzi/pods/limits.js` | which routes each door serves, and the public door's limits |
| `uzi/pods/accounts.js` | the accounts database: SQLite, scrypt hashes, hashed session tokens |
| `uzi/pods/admin.js` | sets the admin password from stdin, inside the gate pod |
| `uzi/pods/guard.js` | the account routes and the role checks |
| `uzi/pods/server.js` | a player server on :7000 |
| `uzi/pods/logic.js` | the rules, shared with the browser and the tests |
| `uzi/tests/*.test.mjs` | the gate's own tests |
| `Assets/Terminal/uzi.bat` | starts Uzi Server Control (admin only) |
| `src/terminal/auth.js`, `src/terminal/terminal.js` | the Terminal's login, register, roles and history |
| `src/terminal/uzi-app.js`, `uzi-layout.js`, `uzi-ascii.js`, `hit.js` | Uzi Server Control in the Terminal |
| `src/uzi/gate.js`, `src/uzi/model.js` | gate calls and the view model |
| `src/uzi/public-gate.js` | the public address the web site's Terminal uses |
| `src/terminal/net.js`, `src/terminal/link-label.js` | the Terminal game's link and gold label |
