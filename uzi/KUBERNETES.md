# How the Kubernetes side works

A short map of every Kubernetes piece behind the Terminal game and what it does. For playing, commands in the Terminal and Uzi Server Control, see [README.md](README.md).

```
 browser (Terminal) ──► localhost:7070 (this PC, everything)  ─┐  kubectl port-forward    ┌► made-in-heaven pod (node desktop-control-plane)
                    ──► localhost:7071 (players only) ◄─ Funnel ┴► svc/uzi-gate ► gate pod ┼► epitaph pod        (node desktop-worker)
                                                                       │       by pod IP   ├► c-moon pod         (node desktop-worker2)
                                                     Kubernetes API ◄──┤                   └► holy-diver pod     (node desktop-worker3)
                                                     /data/uzi.db  ◄───┘ (volume uzi-data: accounts)
```

The browser never talks to a game server. It talks only to the **gate**, and the gate talks to the servers and to the Kubernetes API.

## What is in the cluster

Everything lives in namespace **`uzi`** (defined in `k8s/uzi.yaml`).

| piece | kind | what it is for |
|---|---|---|
| `uzi-gate` | Deployment, 1 pod | the one way in: accounts, joins, heartbeats, the admin controls |
| `made-in-heaven`, `epitaph`, `c-moon`, `holy-diver` | Deployments, 1 pod each | the four player servers |
| `uzi-gate` and one per server | Services | stable names and ports (7070/7071 for the gate, 7000 for servers) |
| `uzi-data` | PersistentVolumeClaim, 64 Mi | the accounts database `/data/uzi.db`; survives restarts |
| `uzi-code` | ConfigMap | the code of every pod (`pods/*.js`), mounted read-only at `/app` |
| `uzi-host` | ConfigMap | this PC's IP and MAC, and the public address, for Uzi's player list |
| `uzi-gate` | ServiceAccount + Role + ClusterRole | lets the gate read nodes, pods and deployments, and scale deployments in `uzi` |
| `uzi/server=<id>` | node labels | pin each server to its own node |

Every pod runs the stock `node:22-alpine` image. There is no image build: the code arrives through the `uzi-code` ConfigMap.

## How each part works

**Pinning a server to a node.** `uzi up` labels the nodes in order: the control plane gets `uzi/server=made-in-heaven`, then the workers get epitaph, c-moon and holy-diver. Each server Deployment has a `nodeSelector` on its label, so its pod can only run on that node. Every pod tolerates the control plane's taint, so Made in Heaven can run there; the gate isn't pinned and may land on any node.

**Shipping code.** `uzi up` hashes `uzi/pods/*`. If the hash differs from the one stored on the `uzi-code` ConfigMap, it replaces the ConfigMap and runs `rollout restart`, so pods restart only when their code changed.

**Health checks.** Every pod answers `GET /healthz`. Kubernetes uses it as a readiness probe (every 2 s) and a liveness probe (every 10 s; 6 misses restart the pod).

**The gate's view of the cluster.** Every 2 s the gate asks the Kubernetes API, with its service-account token, for:
- the nodes, and whether each kubelet is `Ready`;
- the server deployments and pods (`uzi/role=server`);
- the `uzi-host` ConfigMap.

It then probes each server's `/status` directly at its **pod IP** and times the answer: that is the server ping. It uses pod IPs because Services depend on kube-proxy, which is broken in this cluster (see below). If the API stalls, the gate keeps its last good answers for 15 s instead of reporting everything offline.

**Joining a server** (`POST /api/join`):
1. The gate checks the login, then refreshes its view.
2. If no kubelet is Ready, the join is refused (`kubelet-offline`).
3. "Auto" picks a ready server whose node is Ready and that is not full (16 players): fewest players first, then the lowest probe ping. A named server is refused if its node isn't Ready, it is stopped or down, or it is full.
4. The gate calls that server's `/join` with a session id, and the player is in.

Players get back only the session id and the server's name. The admin also gets the node, IP and MAC. This privacy fix is in the code but not deployed: it takes effect after the next `uzi\uzi.cmd up`.

**Staying connected** (`POST /api/beat`). The game sends a heartbeat every 2 s.
- The gate checks that the cluster and the server's own node are still Ready; otherwise it removes the player (`kubelet-offline`).
- It passes the player's round trip plus the server probe to the server as the ping.
- A server forgets a session that has been silent for 10 s.

**Stop and start a server** (admin, `POST /api/scale`). The gate patches the Deployment's `scale` to 0 replicas (stopped) or 1 (started). Kubernetes removes or recreates the pod. This is the only write the gate makes to the cluster.

**Kick a player** (admin, `POST /api/kick`). The gate tells the server to drop the session. The player's next heartbeat answers `kicked`, and the game stops retrying.

**Accounts.** The gate keeps them in SQLite (`node:sqlite`) on the `uzi-data` volume, with scrypt-hashed passwords and hashed session tokens. The gate Deployment uses the `Recreate` strategy so only one pod ever writes the database. `uzi admin-password` pipes the password into `kubectl exec` → `admin.js set` inside the gate pod; it never lands in a file.

**The two doors.** The gate listens on two ports:
- **7070**: this PC only. Every route, including the admin controls.
- **7071**: the public door, which Tailscale Funnel serves to the internet. Players only, with limits: 10 logins a minute per address, 3 new accounts a day per address and 50 in all. The admin routes answer `local-only` there.

Both reach the gate through a `kubectl port-forward` to `svc/uzi-gate`. The `uzi up` watchdog restarts it within 2 s if it drops.

## The gate's functions

| route | who | does |
|---|---|---|
| `GET /api/health` | anyone | is the gate up, how many kubelets are Ready |
| `GET /api/servers` | anyone | the four servers: state, players, kubelet |
| `POST /api/register`, `/api/login`, `/api/logout`, `GET /api/me` | anyone | accounts and sessions |
| `POST /api/join`, `/api/beat`, `/api/leave` | logged-in player | join a server, heartbeat, leave |
| `GET /api/state` | admin, door 7070 | everything Uzi Server Control draws: nodes, servers, players, the log |
| `POST /api/kick` | admin, door 7070 | drop a player |
| `POST /api/scale` | admin, door 7070 | stop (0) or start (1) a server |

Each player server (port 7000, called only by the gate) has `GET /healthz`, `GET /status`, and `POST /join`, `/beat`, `/leave`, `/kick`.

## The commands

| `uzi\uzi.cmd …` | does |
|---|---|
| `up` | label nodes, `kubectl apply`, ship code, save this PC's IP and MAC, wait for the pods, start the port-forward, open the Funnel |
| `up -Local` | the same, with the Funnel closed |
| `status` | nodes, pods, port-forward, gate health, admin password, Funnel |
| `stop` | close the Funnel and the port-forward; the cluster keeps running, players see offline |
| `down` | asks, then deletes namespace `uzi` (accounts included) and the node labels |
| `admin-password` | set the admin's password (hidden prompt, stored only as a hash) |
| `open` | open the Terminal in the browser |

## Known quirks of this cluster

- **kube-proxy crash-loops** on all four nodes (Docker Desktop's kind mode), so Service IPs are unreliable. The gate reaches servers by pod IP, and the browser reaches the gate through the port-forward, so the game doesn't depend on kube-proxy.
- **The API stalls** now and then for a few seconds. The gate rides it out on its last good answers for 15 s, and Uzi shows "API slow".
