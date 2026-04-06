import { Injectable, signal, computed } from '@angular/core';
import { KubernetesCluster, ClusterConnectConfig, Toast } from '../models/models';
import { EtcdService } from './etcd.service';

@Injectable({ providedIn: 'root' })
export class ClusterService {
  clusters = signal<KubernetesCluster[]>([]);
  activeCluster = signal<KubernetesCluster | null>(null);
  toasts = signal<Toast[]>([]);

  constructor(private etcdService: EtcdService) {
    this.loadFromStorage();
  }

  private loadFromStorage(): void {
    try {
      const saved = localStorage.getItem('etcd_clusters');
      if (saved) {
        const parsed: KubernetesCluster[] = JSON.parse(saved);
        // Reset status on load
        this.clusters.set(parsed.map(c => ({ ...c, status: 'disconnected' as const, etcdPods: [] })));
      }
    } catch {}
  }

  private saveToStorage(): void {
    const toSave = this.clusters().map(c => ({
      ...c,
      status: 'disconnected' as const,
      etcdPods: undefined
    }));
    localStorage.setItem('etcd_clusters', JSON.stringify(toSave));
  }

  addCluster(config: ClusterConnectConfig): KubernetesCluster {
    const cluster: KubernetesCluster = {
      id: crypto.randomUUID(),
      name: config.name,
      namespace: config.namespace,
      kubeconfig: config.kubeconfig,
      server: config.server,
      token: config.token,
      etcdIngress: config.etcdIngress,
      status: 'disconnected',
      addedAt: new Date()
    };
    this.clusters.update(cs => [...cs, cluster]);
    this.saveToStorage();
    return cluster;
  }

  removeCluster(id: string): void {
    if (this.activeCluster()?.id === id) {
      this.activeCluster.set(null);
    }
    this.clusters.update(cs => cs.filter(c => c.id !== id));
    this.saveToStorage();
  }

  connect(cluster: KubernetesCluster): Promise<void> {
    return new Promise((resolve, reject) => {
      this.updateClusterStatus(cluster.id, 'connecting');

      // Set etcd API endpoint from ingress
      if (cluster.etcdIngress) {
        this.etcdService.setBaseUrl(cluster.etcdIngress);
      }

      // Simulate connection + pod discovery
      setTimeout(() => {
        this.etcdService.getEtcdPods(cluster.namespace).subscribe({
          next: (pods) => {
            this.clusters.update(cs => cs.map(c =>
              c.id === cluster.id
                ? { ...c, status: 'connected', etcdPods: pods, lastConnected: new Date() }
                : c
            ));
            const updated = this.clusters().find(c => c.id === cluster.id)!;
            this.activeCluster.set(updated);
            this.saveToStorage();
            this.showToast('success', `Connected to ${cluster.name}`);
            resolve();
          },
          error: (err) => {
            this.updateClusterStatus(cluster.id, 'error');
            this.showToast('error', `Failed to connect: ${err.message}`);
            reject(err);
          }
        });
      }, 800);
    });
  }

  disconnect(clusterId: string): void {
    this.updateClusterStatus(clusterId, 'disconnected');
    if (this.activeCluster()?.id === clusterId) {
      this.activeCluster.set(null);
    }
    this.showToast('info', 'Disconnected from cluster');
  }

  private updateClusterStatus(id: string, status: KubernetesCluster['status']): void {
    this.clusters.update(cs => cs.map(c => c.id === id ? { ...c, status } : c));
  }

  showToast(type: Toast['type'], message: string, duration = 3500): void {
    const toast: Toast = { id: crypto.randomUUID(), type, message, duration };
    this.toasts.update(ts => [...ts, toast]);
    setTimeout(() => {
      this.toasts.update(ts => ts.filter(t => t.id !== toast.id));
    }, duration);
  }

  dismissToast(id: string): void {
    this.toasts.update(ts => ts.filter(t => t.id !== id));
  }
}
