import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { KubernetesCluster } from '../../models/models';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <aside class="sidebar">
      <!-- Brand -->
      <div class="sidebar-brand">
        <svg width="20" height="20" viewBox="0 0 48 48" fill="none">
          <path d="M24 4L42 14V34L24 44L6 34V14L24 4Z" stroke="#388bfd" stroke-width="2.5" fill="none"/>
          <circle cx="24" cy="24" r="5" fill="#388bfd"/>
          <line x1="24" y1="9" x2="24" y2="19" stroke="#388bfd" stroke-width="2"/>
          <line x1="24" y1="29" x2="24" y2="39" stroke="#388bfd" stroke-width="2"/>
          <line x1="10" y1="17" x2="19" y2="22" stroke="#388bfd" stroke-width="2"/>
          <line x1="29" y1="26" x2="38" y2="31" stroke="#388bfd" stroke-width="2"/>
          <line x1="38" y1="17" x2="29" y2="22" stroke="#388bfd" stroke-width="2"/>
          <line x1="19" y1="26" x2="10" y2="31" stroke="#388bfd" stroke-width="2"/>
        </svg>
        <span class="brand-name">etcd workbench</span>
      </div>

      <!-- Active cluster info -->
      @if (activeCluster) {
        <div class="active-cluster">
          <div class="cluster-header">
            <span class="status-dot" [class]="activeCluster.status === 'connected' ? 'online' : 'offline'"></span>
            <span class="cluster-name">{{ activeCluster.name }}</span>
          </div>
          <div class="cluster-meta">
            <span class="tag">{{ activeCluster.namespace }}</span>
          </div>
          @if (activeCluster.etcdPods && activeCluster.etcdPods.length > 0) {
            <div class="pods-list">
              @for (pod of activeCluster.etcdPods; track pod.name) {
                <div class="pod-item">
                  <span class="pod-dot" [class.ready]="pod.ready"></span>
                  <span class="pod-name">{{ pod.name }}</span>
                  <span class="pod-status">{{ pod.status }}</span>
                </div>
              }
            </div>
          }
        </div>
      }

      <!-- Nav -->
      <nav class="sidebar-nav">
        <div class="nav-section-label">Navigation</div>

        <button class="nav-item" [class.active]="selectedView === 'keys'" (click)="selectView.emit('keys')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>
          </svg>
          <span>Key Browser</span>
        </button>

        <button class="nav-item" [class.active]="selectedView === 'archive'" (click)="selectView.emit('archive')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/>
          </svg>
          <span>Archive</span>
        </button>
      </nav>

      <!-- Cluster list -->
      <div class="sidebar-section">
        <div class="section-header">
          <span class="nav-section-label">Clusters</span>
          <button class="btn btn-ghost btn-icon" data-tooltip="Add cluster" (click)="connectNew.emit()">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
          </button>
        </div>

        @for (cluster of clusters; track cluster.id) {
          <div class="cluster-item" [class.active]="activeCluster?.id === cluster.id" (click)="selectCluster.emit(cluster.id)">
            <span class="status-dot" [ngClass]="{
              online: cluster.status === 'connected',
              connecting: cluster.status === 'connecting',
              offline: cluster.status === 'disconnected' || cluster.status === 'error'
            }"></span>
            <div class="cluster-item-info">
              <span class="cluster-item-name">{{ cluster.name }}</span>
              <span class="cluster-item-ns">{{ cluster.namespace }}</span>
            </div>
            @if (cluster.status === 'connecting') {
              <span class="spinner" style="width:10px;height:10px;border-width:1.5px"></span>
            }
          </div>
        }

        @if (clusters.length === 0) {
          <div class="sidebar-empty">
            <p>No clusters yet</p>
            <button class="btn btn-secondary btn-sm" (click)="connectNew.emit()">Add cluster</button>
          </div>
        }
      </div>

      <!-- Footer -->
      <div class="sidebar-footer">
        <span class="version-tag">v1.0.0</span>
        <span class="footer-text">Etcd K8s Workbench</span>
      </div>
    </aside>
  `,
  styles: [`
    .sidebar {
      width: var(--sidebar-width);
      background: var(--bg-sidebar);
      border-right: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      overflow: hidden;
    }

    .sidebar-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 14px 16px;
      border-bottom: 1px solid var(--border);
      height: var(--toolbar-height);
      flex-shrink: 0;

      .brand-name {
        font-size: 13px;
        font-weight: 600;
        color: var(--text-primary);
        letter-spacing: -0.2px;
      }
    }

    .active-cluster {
      padding: 12px 16px;
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
    }

    .cluster-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 6px;

      .cluster-name {
        font-size: 13px;
        font-weight: 600;
        color: var(--text-primary);
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }

    .cluster-meta {
      margin-bottom: 8px;
    }

    .pods-list {
      display: flex;
      flex-direction: column;
      gap: 3px;
      margin-top: 8px;
    }

    .pod-item {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      color: var(--text-secondary);

      .pod-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--text-muted);
        flex-shrink: 0;

        &.ready { background: var(--text-success); }
      }

      .pod-name {
        font-family: var(--font-mono);
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .pod-status {
        font-size: 10px;
        color: var(--text-muted);
      }
    }

    .sidebar-nav {
      padding: 12px 8px 8px;
      flex-shrink: 0;
    }

    .nav-section-label {
      font-size: 10px;
      font-weight: 600;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.6px;
      padding: 0 8px;
      margin-bottom: 4px;
    }

    .nav-item {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
      padding: 7px 8px;
      border-radius: var(--radius-md);
      background: transparent;
      color: var(--text-secondary);
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      text-align: left;
      transition: all var(--transition);

      &:hover { background: var(--bg-hover); color: var(--text-primary); }
      &.active { background: var(--accent-blue-subtle); color: var(--accent-blue); }

      svg { flex-shrink: 0; }
    }

    .sidebar-section {
      flex: 1;
      overflow-y: auto;
      padding: 12px 8px;
      border-top: 1px solid var(--border);

      .section-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 8px;
        margin-bottom: 6px;
      }
    }

    .cluster-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 7px 8px;
      border-radius: var(--radius-md);
      cursor: pointer;
      transition: all var(--transition);
      margin-bottom: 2px;

      &:hover { background: var(--bg-hover); }
      &.active { background: var(--accent-blue-subtle); }
    }

    .cluster-item-info {
      flex: 1;
      min-width: 0;

      .cluster-item-name {
        display: block;
        font-size: 12px;
        font-weight: 500;
        color: var(--text-primary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .cluster-item-ns {
        font-size: 10px;
        color: var(--text-muted);
        font-family: var(--font-mono);
      }
    }

    .sidebar-empty {
      padding: 16px 8px;
      text-align: center;
      color: var(--text-muted);
      font-size: 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      align-items: center;
    }

    .sidebar-footer {
      padding: 10px 16px;
      border-top: 1px solid var(--border);
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;

      .version-tag {
        font-size: 10px;
        background: var(--bg-surface-2);
        color: var(--text-muted);
        padding: 1px 6px;
        border-radius: 10px;
        font-family: var(--font-mono);
      }

      .footer-text {
        font-size: 10px;
        color: var(--text-muted);
      }
    }
  `]
})
export class SidebarComponent {
  @Input() activeCluster: any = null;
  @Input() clusters: any[] = [];
  @Input() selectedView: string = 'keys';
  @Output() connectNew = new EventEmitter<void>();
  @Output() selectCluster = new EventEmitter<string>();
  @Output() selectView = new EventEmitter<string>();
}
