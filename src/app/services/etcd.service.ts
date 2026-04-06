import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, of, throwError, from } from 'rxjs';
import { map, catchError, delay } from 'rxjs/operators';
import {
  EtcdKey, EtcdKeyVersion, EtcdStats, KubernetesCluster, ImportPayload, EtcdPod
} from '../models/models';

// ============================================================
// ETCD Service - communicates with etcd via K8s ingress
// The etcd namespace exposes etcd via ingress with domain
// All REST calls go to: https://<ingress-domain>/v3/...
// ============================================================

@Injectable({ providedIn: 'root' })
export class EtcdService {
  private baseUrl = '';
  private headers = new HttpHeaders({ 'Content-Type': 'application/json' });

  // Mock data for demo/dev - replace with real HTTP calls
  private mockKeys: EtcdKey[] = [
    { key: '/app/config/database/host', value: 'postgres-svc.default.svc.cluster.local', version: 3, createRevision: 10, modRevision: 22 },
    { key: '/app/config/database/port', value: '5432', version: 1, createRevision: 11, modRevision: 11 },
    { key: '/app/config/redis/host', value: 'redis-svc.default.svc.cluster.local', version: 2, createRevision: 12, modRevision: 18 },
    { key: '/app/config/redis/port', value: '6379', version: 1, createRevision: 13, modRevision: 13 },
    { key: '/app/config/api/rate-limit', value: '1000', version: 4, createRevision: 14, modRevision: 30 },
    { key: '/app/config/api/timeout', value: '30s', version: 2, createRevision: 15, modRevision: 19 },
    { key: '/app/secrets/jwt-secret', value: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...', version: 1, createRevision: 16, modRevision: 16 },
    { key: '/app/secrets/db-password', value: '***ENCRYPTED***', version: 2, createRevision: 17, modRevision: 20 },
    { key: '/kubernetes/leases/kube-controller-manager', value: '{"holderIdentity":"controller-0","leaseDurationSeconds":15}', version: 10, createRevision: 1, modRevision: 101 },
    { key: '/kubernetes/leases/kube-scheduler', value: '{"holderIdentity":"scheduler-0","leaseDurationSeconds":15}', version: 10, createRevision: 2, modRevision: 102 },
    { key: '/feature-flags/dark-mode', value: 'true', version: 1, createRevision: 50, modRevision: 50 },
    { key: '/feature-flags/beta-signup', value: 'false', version: 3, createRevision: 51, modRevision: 65 },
    { key: '/services/payment/endpoint', value: 'https://payments.internal.svc/api/v2', version: 1, createRevision: 60, modRevision: 60, archived: true, archivedAt: new Date('2025-03-01') },
    { key: '/services/payment/timeout', value: '10s', version: 1, createRevision: 61, modRevision: 61, archived: true, archivedAt: new Date('2025-03-01') },
  ];

  private nextRevision = 200;

  constructor(private http: HttpClient) {}

  setBaseUrl(ingress: string): void {
    this.baseUrl = ingress.endsWith('/') ? ingress.slice(0, -1) : ingress;
  }

  // ---- Keys CRUD ----

  listKeys(prefix?: string, includeArchived = false): Observable<EtcdKey[]> {
    // Production: POST /v3/kv/range with key prefix range
    // return this.http.post<any>(`${this.baseUrl}/v3/kv/range`, {
    //   key: btoa(prefix || '/'),
    //   range_end: btoa(prefix ? prefix + '\xff' : '\xff')
    // }, { headers: this.headers }).pipe(map(r => this.parseRangeResponse(r)));

    // Mock implementation:
    return of(this.mockKeys.filter(k => {
      if (!includeArchived && k.archived) return false;
      if (prefix && !k.key.startsWith(prefix)) return false;
      return true;
    })).pipe(delay(200));
  }

  getKey(key: string): Observable<EtcdKey | null> {
    // Production: POST /v3/kv/range with exact key
    const found = this.mockKeys.find(k => k.key === key) || null;
    return of(found).pipe(delay(100));
  }

  putKey(key: string, value: string, ttl?: number): Observable<void> {
    // Production: POST /v3/kv/put
    // return this.http.post<void>(`${this.baseUrl}/v3/kv/put`, {
    //   key: btoa(key), value: btoa(value)
    // }, { headers: this.headers });

    return new Observable(obs => {
      setTimeout(() => {
        const idx = this.mockKeys.findIndex(k => k.key === key);
        this.nextRevision++;
        if (idx >= 0) {
          this.mockKeys[idx].value = value;
          this.mockKeys[idx].version++;
          this.mockKeys[idx].modRevision = this.nextRevision;
        } else {
          this.mockKeys.push({
            key, value, version: 1,
            createRevision: this.nextRevision,
            modRevision: this.nextRevision,
            ttl
          });
        }
        obs.next();
        obs.complete();
      }, 300);
    });
  }

  deleteKey(key: string): Observable<void> {
    // Production: POST /v3/kv/deleterange
    return new Observable(obs => {
      setTimeout(() => {
        this.mockKeys = this.mockKeys.filter(k => k.key !== key);
        obs.next();
        obs.complete();
      }, 200);
    });
  }

  deletePrefix(prefix: string): Observable<number> {
    return new Observable(obs => {
      setTimeout(() => {
        const before = this.mockKeys.length;
        this.mockKeys = this.mockKeys.filter(k => !k.key.startsWith(prefix));
        obs.next(before - this.mockKeys.length);
        obs.complete();
      }, 300);
    });
  }

  // ---- Versioning ----

  getKeyVersions(key: string): Observable<EtcdKeyVersion[]> {
    // Production: use watch/history API
    // Mock: generate fake history
    const current = this.mockKeys.find(k => k.key === key);
    if (!current) return of([]);

    const versions: EtcdKeyVersion[] = [];
    for (let i = current.version; i >= 1; i--) {
      versions.push({
        modRevision: current.modRevision - (current.version - i) * 3,
        version: i,
        value: i === current.version ? current.value : `[previous value v${i}]`,
        modifiedAt: new Date(Date.now() - (current.version - i) * 86400000)
      });
    }
    return of(versions).pipe(delay(150));
  }

  // ---- Archive ----

  archiveKey(key: string): Observable<void> {
    return new Observable(obs => {
      setTimeout(() => {
        const idx = this.mockKeys.findIndex(k => k.key === key);
        if (idx >= 0) {
          this.mockKeys[idx].archived = true;
          this.mockKeys[idx].archivedAt = new Date();
        }
        obs.next();
        obs.complete();
      }, 200);
    });
  }

  unarchiveKey(key: string): Observable<void> {
    return new Observable(obs => {
      setTimeout(() => {
        const idx = this.mockKeys.findIndex(k => k.key === key);
        if (idx >= 0) {
          this.mockKeys[idx].archived = false;
          delete this.mockKeys[idx].archivedAt;
        }
        obs.next();
        obs.complete();
      }, 200);
    });
  }

  getArchivedKeys(): Observable<EtcdKey[]> {
    return of(this.mockKeys.filter(k => k.archived)).pipe(delay(150));
  }

  // ---- Import / Export ----

  importKeys(payload: ImportPayload): Observable<{ imported: number; skipped: number; errors: string[] }> {
    return new Observable(obs => {
      setTimeout(() => {
        let imported = 0;
        const errors: string[] = [];

        for (const item of payload.keys) {
          try {
            const fullKey = payload.prefix ? `${payload.prefix}${item.key}` : item.key;
            const existing = this.mockKeys.findIndex(k => k.key === fullKey);

            if (existing >= 0 && !payload.overwrite) {
              errors.push(`Key "${fullKey}" already exists (skipped)`);
              continue;
            }

            this.nextRevision++;
            if (existing >= 0) {
              this.mockKeys[existing].value = item.value;
              this.mockKeys[existing].version++;
              this.mockKeys[existing].modRevision = this.nextRevision;
            } else {
              this.mockKeys.push({
                key: fullKey,
                value: item.value,
                version: 1,
                createRevision: this.nextRevision,
                modRevision: this.nextRevision,
                ttl: item.ttl
              });
            }
            imported++;
          } catch (e) {
            errors.push(`Failed to import key: ${item.key}`);
          }
        }

        obs.next({ imported, skipped: errors.length, errors });
        obs.complete();
      }, 800);
    });
  }

  exportKeys(prefix?: string): Observable<EtcdKey[]> {
    return this.listKeys(prefix);
  }

  // ---- Cluster info ----

  getClusterStats(): Observable<EtcdStats> {
    return of({
      totalKeys: this.mockKeys.filter(k => !k.archived).length,
      archivedKeys: this.mockKeys.filter(k => k.archived).length,
      clusterHealth: 'healthy' as const,
      memberCount: 3,
      leaderChange: 2,
      currentRevision: this.nextRevision
    }).pipe(delay(300));
  }

  getEtcdPods(namespace: string): Observable<EtcdPod[]> {
    // Production: kubectl GET /api/v1/namespaces/{ns}/pods?labelSelector=app=etcd
    return of([
      { name: 'etcd-0', namespace, status: 'Running' as const, ip: '10.0.0.1', ready: true, restarts: 0, age: '12d' },
      { name: 'etcd-1', namespace, status: 'Running' as const, ip: '10.0.0.2', ready: true, restarts: 1, age: '12d' },
      { name: 'etcd-2', namespace, status: 'Running' as const, ip: '10.0.0.3', ready: true, restarts: 0, age: '12d' },
    ]).pipe(delay(400));
  }

  // ---- Helpers ----

  private parseRangeResponse(resp: any): EtcdKey[] {
    if (!resp.kvs) return [];
    return resp.kvs.map((kv: any) => ({
      key: atob(kv.key),
      value: atob(kv.value),
      version: parseInt(kv.version),
      createRevision: parseInt(kv.create_revision),
      modRevision: parseInt(kv.mod_revision),
      lease: kv.lease
    }));
  }

  searchKeys(query: string): Observable<EtcdKey[]> {
    return of(this.mockKeys.filter(k =>
      !k.archived && k.key.toLowerCase().includes(query.toLowerCase())
    )).pipe(delay(100));
  }
}
