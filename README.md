# Etcd K8s Workbench

A production-grade Angular UI for managing etcd keys in Kubernetes clusters — inspired by [etcd-workbench](https://github.com/tzfun/etcd-workbench).

## Features

| Feature | Description |
|---|---|
| **Cluster Connect** | Connect via kubeconfig or bearer token; auto-discovers etcd pods |
| **Key Browser** | Tree-view and list-view with prefix filtering and live search |
| **Key Editor** | Full editor with syntax modes (text / JSON / YAML / base64), line numbers, format & copy |
| **Version History** | View all versions of a key; side-by-side diff; one-click restore |
| **Archive** | Soft-delete keys to archive; restore or permanently delete; export archive to JSON |
| **JSON Import** | Drag-and-drop or paste JSON; flat `{key:val}` and array `[{key,value}]` formats; prefix + overwrite options |
| **Multi-cluster** | Manage multiple K8s clusters; sessions persisted in localStorage |
| **Toast notifications** | Success / error / info feedback on all operations |

---

## Architecture

```
Angular 17 (Standalone Components + Signals)
  ├── WorkbenchComponent        ← shell, layout, routing
  ├── SidebarComponent          ← cluster list, pod status, nav
  ├── ToolbarComponent          ← search, import, disconnect
  ├── KeyBrowserComponent       ← tree/list view, context menu
  ├── KeyEditorComponent        ← value editor, save/delete
  ├── KeyVersionsComponent      ← version history, diff view
  ├── KeyArchiveComponent       ← archive management
  ├── KeyImportComponent        ← 3-step JSON import wizard
  └── ClusterConnectComponent   ← kubeconfig / token auth modal

Services
  ├── EtcdService               ← all etcd CRUD via K8s ingress REST API
  └── ClusterService            ← cluster state, connections, toasts
```

---

## Prerequisites

- Node.js 18+
- Angular CLI 17: `npm install -g @angular/cli`
- A Kubernetes cluster with:
  - etcd StatefulSet in its own namespace (e.g. `etcd`)
  - etcd Service exposing port 2379
  - Ingress with a domain pointing to the etcd HTTP API

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start dev server
ng serve

# 3. Open http://localhost:4200
```

---

## Connecting to Your Cluster

When the app opens, click **"Connect to Cluster"** and fill in:

| Field | Example |
|---|---|
| Cluster Name | `production` |
| etcd Namespace | `etcd` |
| etcd Ingress URL | `https://etcd.yourdomain.com` |
| Auth | Kubeconfig YAML or Bearer Token |

The app will auto-discover your etcd pods in the specified namespace.

---

## Wiring Up the Real etcd API

The `EtcdService` (`src/app/services/etcd.service.ts`) ships with **mock data** so you can run it immediately without a cluster. To connect to your real etcd:

### etcd gRPC-gateway REST (recommended)

Your ingress must expose the [etcd v3 gRPC-gateway](https://etcd.io/docs/v3.5/dev-guide/api_grpc_gateway/).

Uncomment the real HTTP calls in `EtcdService`:

```typescript
// List keys
listKeys(prefix?: string): Observable<EtcdKey[]> {
  return this.http.post<any>(`${this.baseUrl}/v3/kv/range`, {
    key: btoa(prefix || '/'),
    range_end: btoa(prefix ? prefix + '\xff' : '\xff')
  }, { headers: this.headers }).pipe(map(r => this.parseRangeResponse(r)));
}

// Put key
putKey(key: string, value: string): Observable<void> {
  return this.http.post<void>(`${this.baseUrl}/v3/kv/put`, {
    key: btoa(key), value: btoa(value)
  }, { headers: this.headers });
}

// Delete key
deleteKey(key: string): Observable<void> {
  return this.http.post<void>(`${this.baseUrl}/v3/kv/deleterange`, {
    key: btoa(key)
  }, { headers: this.headers });
}
```

### Kubernetes API proxy (alternative)

To talk to etcd via `kubectl proxy`:

```bash
kubectl proxy --port=8001
# Then set baseUrl to: http://localhost:8001/api/v1/namespaces/etcd/pods/etcd-0:2379/proxy
```

### CORS

If your ingress doesn't allow CORS, add a proxy in `proxy.conf.json`:

```json
{
  "/v3": {
    "target": "https://etcd.yourdomain.com",
    "secure": true,
    "changeOrigin": true,
    "logLevel": "debug"
  }
}
```

And in `angular.json` dev-server options:
```json
"proxyConfig": "proxy.conf.json"
```

---

## etcd Kubernetes Setup Reference

If you need to set up the etcd ingress, here's a minimal example:

```yaml
# Ingress exposing etcd HTTP API
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: etcd-api
  namespace: etcd
  annotations:
    nginx.ingress.kubernetes.io/backend-protocol: "HTTP"
    nginx.ingress.kubernetes.io/proxy-read-timeout: "3600"
spec:
  rules:
  - host: etcd.yourdomain.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: etcd-svc
            port:
              number: 2379
```

---

## JSON Import Format

### Flat object (simplest)
```json
{
  "/app/config/host": "postgres.default.svc",
  "/app/config/port": "5432",
  "/feature-flags/dark-mode": "true"
}
```

### Array format (with TTL support)
```json
[
  { "key": "/app/config/host", "value": "postgres.default.svc" },
  { "key": "/app/config/session-ttl", "value": "3600", "ttl": 86400 }
]
```

---

## Build for Production

```bash
ng build --configuration production
# Output in dist/etcd-k8s-workbench/
```

Deploy the `dist/` folder to any static host (Nginx, S3, Netlify, etc.).

---

## Project Structure

```
src/
├── app/
│   ├── components/
│   │   ├── workbench/          ← main shell
│   │   ├── sidebar/            ← left nav
│   │   ├── toolbar/            ← top bar
│   │   ├── cluster-connect/    ← connection modal
│   │   ├── key-browser/        ← key tree/list
│   │   ├── key-editor/         ← value editor
│   │   ├── key-versions/       ← history + diff
│   │   ├── key-archive/        ← archive manager
│   │   └── key-import/         ← JSON import wizard
│   ├── services/
│   │   ├── etcd.service.ts     ← etcd API calls
│   │   └── cluster.service.ts  ← cluster state
│   └── models/
│       └── models.ts           ← TypeScript interfaces
├── styles.scss                 ← global dark theme
└── index.html
```

---

## License

MIT
