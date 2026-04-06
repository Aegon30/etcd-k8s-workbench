// ============================================================
// ETCD K8s Workbench - Data Models
// ============================================================

export interface KubernetesCluster {
  id: string;
  name: string;
  kubeconfig?: string;
  server?: string;
  token?: string;
  namespace: string;
  etcdIngress?: string;
  status: 'connected' | 'disconnected' | 'connecting' | 'error';
  etcdPods?: EtcdPod[];
  addedAt: Date;
  lastConnected?: Date;
}

export interface EtcdPod {
  name: string;
  namespace: string;
  status: 'Running' | 'Pending' | 'Failed' | 'Unknown';
  ip?: string;
  ready: boolean;
  restarts: number;
  age: string;
}

export interface EtcdKey {
  key: string;
  value: string;
  version: number;
  createRevision: number;
  modRevision: number;
  lease?: string;
  ttl?: number;
  archived?: boolean;
  archivedAt?: Date;
  tags?: string[];
}

export interface EtcdKeyVersion {
  modRevision: number;
  version: number;
  value: string;
  modifiedAt?: Date;
}

export interface EtcdStats {
  totalKeys: number;
  archivedKeys: number;
  clusterHealth: 'healthy' | 'degraded' | 'unhealthy';
  memberCount: number;
  leaderChange: number;
  currentRevision: number;
}

export interface ImportPayload {
  keys: { key: string; value: string; ttl?: number }[];
  format: 'flat' | 'nested';
  prefix?: string;
  overwrite: boolean;
}

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
  duration?: number;
}

export interface KeyFilter {
  prefix?: string;
  search?: string;
  showArchived?: boolean;
}

export interface ClusterConnectConfig {
  name: string;
  namespace: string;
  kubeconfig?: string;
  server?: string;
  token?: string;
  etcdIngress?: string;
}
