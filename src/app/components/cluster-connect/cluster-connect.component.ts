import { Component, Output, EventEmitter, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ClusterService } from '../../services/cluster.service';
import { ClusterConnectConfig } from '../../models/models';

@Component({
  selector: 'app-cluster-connect',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="overlay" (click)="onBackdrop($event)">
      <div class="modal connect-modal">
        <div class="modal-header">
          <div class="modal-title">
            <svg width="16" height="16" viewBox="0 0 48 48" fill="none">
              <path d="M24 4L42 14V34L24 44L6 34V14L24 4Z" stroke="#388bfd" stroke-width="3" fill="none"/>
              <circle cx="24" cy="24" r="5" fill="#388bfd"/>
            </svg>
            <h3>Connect to Kubernetes Cluster</h3>
          </div>
          <button class="btn btn-ghost btn-icon" (click)="cancelled.emit()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>

        <div class="modal-body">
          <!-- Auth method tabs -->
          <div class="auth-tabs">
            <button class="auth-tab" [class.active]="authMethod() === 'kubeconfig'" (click)="authMethod.set('kubeconfig')">
              Kubeconfig
            </button>
            <button class="auth-tab" [class.active]="authMethod() === 'token'" (click)="authMethod.set('token')">
              Bearer Token
            </button>
          </div>

          <div class="form-group">
            <label>Cluster Name *</label>
            <input type="text" [(ngModel)]="config.name" placeholder="e.g. production-cluster" />
          </div>

          <div class="form-group">
            <label>etcd Namespace *</label>
            <input type="text" [(ngModel)]="config.namespace" placeholder="e.g. etcd" />
          </div>

          <div class="form-group">
            <label>etcd Ingress URL *</label>
            <input type="text" [(ngModel)]="config.etcdIngress" placeholder="https://etcd.yourdomain.com" />
            <span class="field-hint">The ingress domain exposing your etcd HTTP API (port 2379)</span>
          </div>

          @if (authMethod() === 'kubeconfig') {
            <div class="form-group">
              <label>Kubeconfig</label>
              <textarea
                [(ngModel)]="config.kubeconfig"
                placeholder="Paste your kubeconfig YAML here..."
                rows="6"
                class="mono-textarea"
              ></textarea>
              <span class="field-hint">Or leave empty to use ~/.kube/config</span>
            </div>
          } @else {
            <div class="form-group">
              <label>API Server URL *</label>
              <input type="text" [(ngModel)]="config.server" placeholder="https://kubernetes.default.svc" />
            </div>
            <div class="form-group">
              <label>Bearer Token *</label>
              <textarea
                [(ngModel)]="config.token"
                placeholder="Paste your service account token here..."
                rows="3"
                class="mono-textarea"
              ></textarea>
            </div>
          }

          @if (error()) {
            <div class="error-banner">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              {{ error() }}
            </div>
          }

          <!-- Info box -->
          <div class="info-box">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>
            </svg>
            <div>
              <p>Your etcd pods in the <code>{{ config.namespace || 'etcd' }}</code> namespace will be discovered automatically via the ingress.</p>
              <p>The ingress must expose the etcd v3 gRPC-gateway REST API.</p>
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button class="btn btn-secondary" (click)="cancelled.emit()" [disabled]="connecting()">Cancel</button>
          <button class="btn btn-primary" (click)="onConnect()" [disabled]="!isValid() || connecting()">
            @if (connecting()) {
              <span class="spinner"></span>
              Connecting...
            } @else {
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M5 12h14M12 5l7 7-7 7"/>
              </svg>
              Connect
            }
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .connect-modal {
      max-width: 560px;
    }

    .modal-title {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .auth-tabs {
      display: flex;
      background: var(--bg-surface);
      border-radius: var(--radius-md);
      padding: 3px;
      margin-bottom: 20px;
      border: 1px solid var(--border);
    }

    .auth-tab {
      flex: 1;
      padding: 6px 12px;
      background: transparent;
      border: none;
      border-radius: var(--radius-sm);
      font-size: 12px;
      color: var(--text-secondary);
      cursor: pointer;
      transition: all var(--transition);
      font-weight: 500;

      &.active {
        background: var(--bg-surface-2);
        color: var(--text-primary);
        box-shadow: 0 1px 3px rgba(0,0,0,0.3);
      }
    }

    .mono-textarea {
      font-family: var(--font-mono);
      font-size: 11px;
      resize: vertical;
      min-height: 80px;
      line-height: 1.6;
    }

    .field-hint {
      font-size: 11px;
      color: var(--text-muted);
      margin-top: 4px;
      display: block;
    }

    .error-banner {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 12px;
      background: var(--accent-red-subtle);
      border: 1px solid var(--accent-red);
      border-radius: var(--radius-md);
      color: var(--text-danger);
      font-size: 12px;
      margin-top: 12px;
    }

    .info-box {
      display: flex;
      gap: 10px;
      padding: 10px 12px;
      background: var(--accent-blue-subtle);
      border: 1px solid var(--accent-blue);
      border-radius: var(--radius-md);
      margin-top: 16px;
      font-size: 11px;
      color: var(--text-secondary);
      line-height: 1.6;

      svg { flex-shrink: 0; margin-top: 1px; color: var(--accent-blue); }

      p { margin-bottom: 4px; &:last-child { margin-bottom: 0; } }
      code { font-family: var(--font-mono); color: var(--accent-blue); }
    }
  `]
})
export class ClusterConnectComponent {
  @Output() connected = new EventEmitter<string>();
  @Output() cancelled = new EventEmitter<void>();

  private clusterSvc = inject(ClusterService);

  authMethod = signal<'kubeconfig' | 'token'>('kubeconfig');
  connecting = signal(false);
  error = signal('');

  config: ClusterConnectConfig = {
    name: '',
    namespace: 'etcd',
    kubeconfig: '',
    server: '',
    token: '',
    etcdIngress: ''
  };

  isValid(): boolean {
    return !!(this.config.name && this.config.namespace && this.config.etcdIngress);
  }

  async onConnect(): Promise<void> {
    if (!this.isValid()) return;
    this.connecting.set(true);
    this.error.set('');

    try {
      const cluster = this.clusterSvc.addCluster(this.config);
      await this.clusterSvc.connect(cluster);
      this.connected.emit(cluster.id);
    } catch (e: any) {
      this.error.set(e.message || 'Failed to connect to cluster');
      this.connecting.set(false);
    }
  }

  onBackdrop(e: MouseEvent): void {
    if ((e.target as HTMLElement).classList.contains('overlay')) {
      this.cancelled.emit();
    }
  }
}
