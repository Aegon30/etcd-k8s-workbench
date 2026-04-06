import { Component, computed, effect, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ClusterService } from '../../services/cluster.service';
import { EtcdService } from '../../services/etcd.service';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { ToolbarComponent } from '../toolbar/toolbar.component';
import { KeyBrowserComponent } from '../key-browser/key-browser.component';
import { KeyEditorComponent } from '../key-editor/key-editor.component';
import { ClusterConnectComponent } from '../cluster-connect/cluster-connect.component';
import { KeyImportComponent } from '../key-import/key-import.component';
import { KeyVersionsComponent } from '../key-versions/key-versions.component';
import { KeyArchiveComponent } from '../key-archive/key-archive.component';
import { EtcdKey } from '../../models/models';

@Component({
  selector: 'app-workbench',
  standalone: true,
  imports: [
    CommonModule,
    SidebarComponent,
    ToolbarComponent,
    KeyBrowserComponent,
    KeyEditorComponent,
    ClusterConnectComponent,
    KeyImportComponent,
    KeyVersionsComponent,
    KeyArchiveComponent
  ],
  template: `
    <div class="workbench">
      <!-- Toast Notifications -->
      <div class="toast-container">
        @for (toast of clusterSvc.toasts(); track toast.id) {
          <div class="toast" [class]="'toast-' + toast.type" (click)="clusterSvc.dismissToast(toast.id)">
            <span class="toast-icon">{{ toastIcon(toast.type) }}</span>
            <span>{{ toast.message }}</span>
          </div>
        }
      </div>

      <!-- Sidebar -->
      <app-sidebar
        [activeCluster]="clusterSvc.activeCluster()"
        [clusters]="clusterSvc.clusters()"
        [selectedView]="selectedView()"
        (connectNew)="showConnectModal.set(true)"
        (selectCluster)="onSelectCluster($event)"
        (selectView)="onViewChange($event)"
      />

      <!-- Main content -->
      <div class="workbench-main">
        <!-- Toolbar -->
        <app-toolbar
          [cluster]="clusterSvc.activeCluster()"
          [stats]="stats()"
          (importClicked)="showImportModal.set(true)"
          (archiveClicked)="selectedView.set('archive')"
          (refreshClicked)="onRefresh()"
          (disconnectClicked)="onDisconnect()"
          (searchChange)="onSearch($event)"
        />

        <!-- Content area -->
        <div class="workbench-content">
          @if (!clusterSvc.activeCluster()) {
            <!-- Welcome screen -->
            <div class="welcome-screen">
              <div class="welcome-card">
                <div class="welcome-logo">
                  <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                    <rect width="48" height="48" rx="10" fill="#388bfd20"/>
                    <path d="M24 8L38 16V32L24 40L10 32V16L24 8Z" stroke="#388bfd" stroke-width="2" fill="none"/>
                    <circle cx="24" cy="24" r="5" fill="#388bfd"/>
                    <line x1="24" y1="13" x2="24" y2="19" stroke="#388bfd" stroke-width="1.5"/>
                    <line x1="24" y1="29" x2="24" y2="35" stroke="#388bfd" stroke-width="1.5"/>
                    <line x1="13" y1="18.5" x2="19" y2="21.5" stroke="#388bfd" stroke-width="1.5"/>
                    <line x1="29" y1="26.5" x2="35" y2="29.5" stroke="#388bfd" stroke-width="1.5"/>
                    <line x1="35" y1="18.5" x2="29" y2="21.5" stroke="#388bfd" stroke-width="1.5"/>
                    <line x1="19" y1="26.5" x2="13" y2="29.5" stroke="#388bfd" stroke-width="1.5"/>
                  </svg>
                </div>
                <h2>Etcd K8s Workbench</h2>
                <p>Connect to a Kubernetes cluster to start managing your etcd keys</p>
                <button class="btn btn-primary" (click)="showConnectModal.set(true)">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
                  Connect to Cluster
                </button>
                @if (clusterSvc.clusters().length > 0) {
                  <div class="recent-clusters">
                    <p class="recent-label">Recent clusters</p>
                    @for (c of clusterSvc.clusters().slice(0, 3); track c.id) {
                      <button class="recent-item" (click)="clusterSvc.connect(c)">
                        <span class="status-dot" [class]="c.status === 'connected' ? 'online' : 'offline'"></span>
                        <span>{{ c.name }}</span>
                        <span class="recent-ns">{{ c.namespace }}</span>
                      </button>
                    }
                  </div>
                }
              </div>
            </div>
          } @else {
            @if (selectedView() === 'archive') {
              <app-key-archive
                [cluster]="clusterSvc.activeCluster()!"
                (back)="selectedView.set('keys')"
                (keySelected)="onKeySelected($event)"
              />
            } @else {
              <div class="split-view" [class.editor-open]="selectedKey()">
                <!-- Key browser panel -->
                <div class="browser-panel">
                  <app-key-browser
                    [cluster]="clusterSvc.activeCluster()!"
                    [searchQuery]="searchQuery()"
                    [selectedKey]="selectedKey()"
                    (keySelected)="onKeySelected($event)"
                    (keyDeleted)="onKeyDeleted($event)"
                    (keyArchived)="onKeyArchived($event)"
                    (newKey)="onNewKey()"
                  />
                </div>

                <!-- Editor panel -->
                @if (selectedKey()) {
                  <div class="editor-panel">
                    <app-key-editor
                      [etcdKey]="selectedKey()!"
                      (saved)="onKeySaved($event)"
                      (closed)="selectedKey.set(null)"
                      (versionsRequested)="showVersions($event)"
                    />
                  </div>
                }
              </div>
            }
          }
        </div>
      </div>
    </div>

    <!-- Modals -->
    @if (showConnectModal()) {
      <app-cluster-connect
        (connected)="onClusterConnected($event)"
        (cancelled)="showConnectModal.set(false)"
      />
    }

    @if (showImportModal()) {
      <app-key-import
        (imported)="onImported()"
        (cancelled)="showImportModal.set(false)"
      />
    }

    @if (versionsKey()) {
      <app-key-versions
        [etcdKey]="versionsKey()!"
        (closed)="versionsKey.set(null)"
        (restore)="onRestoreVersion($event)"
      />
    }
  `,
  styles: [`
    .workbench {
      display: flex;
      height: 100vh;
      overflow: hidden;
      background: var(--bg-app);
    }

    .workbench-main {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      min-width: 0;
    }

    .workbench-content {
      flex: 1;
      overflow: hidden;
      position: relative;
    }

    .welcome-screen {
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--bg-app);
    }

    .welcome-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
      max-width: 400px;
      text-align: center;

      h2 {
        font-size: 22px;
        font-weight: 600;
        color: var(--text-primary);
      }

      p {
        font-size: 14px;
        color: var(--text-secondary);
        line-height: 1.6;
      }
    }

    .welcome-logo {
      margin-bottom: 8px;
    }

    .recent-clusters {
      margin-top: 16px;
      width: 100%;

      .recent-label {
        font-size: 11px;
        color: var(--text-muted);
        text-transform: uppercase;
        letter-spacing: 0.5px;
        margin-bottom: 8px;
      }
    }

    .recent-item {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
      padding: 8px 12px;
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      margin-bottom: 4px;
      color: var(--text-primary);
      font-size: 13px;
      text-align: left;
      cursor: pointer;
      transition: all var(--transition);

      &:hover { background: var(--bg-hover); border-color: var(--accent-blue); }

      .recent-ns {
        margin-left: auto;
        font-size: 11px;
        color: var(--text-muted);
        font-family: var(--font-mono);
      }
    }

    .split-view {
      display: flex;
      height: 100%;
      overflow: hidden;

      .browser-panel {
        width: 100%;
        overflow: hidden;
        transition: width 0.2s ease;
      }

      &.editor-open {
        .browser-panel {
          width: 340px;
          min-width: 240px;
          border-right: 1px solid var(--border);
          flex-shrink: 0;
        }
      }

      .editor-panel {
        flex: 1;
        overflow: hidden;
        min-width: 0;
      }
    }

    .toast-icon {
      font-size: 14px;
    }
  `]
})
export class WorkbenchComponent {
  clusterSvc = inject(ClusterService);
  etcdSvc = inject(EtcdService);

  selectedView = signal<'keys' | 'archive'>('keys');
  selectedKey = signal<EtcdKey | null>(null);
  versionsKey = signal<EtcdKey | null>(null);
  showConnectModal = signal(false);
  showImportModal = signal(false);
  searchQuery = signal('');
  stats = signal<any>(null);

  constructor() {
    effect(() => {
      if (this.clusterSvc.activeCluster()) {
        this.loadStats();
      }
    });
  }

  loadStats(): void {
    this.etcdSvc.getClusterStats().subscribe(s => this.stats.set(s));
  }

  onSelectCluster(id: string): void {
    const cluster = this.clusterSvc.clusters().find(c => c.id === id);
    if (cluster) this.clusterSvc.connect(cluster);
  }

  onViewChange(view: string): void {
    this.selectedView.set(view as 'keys' | 'archive');
  }

  onClusterConnected(clusterId: string): void {
    this.showConnectModal.set(false);
    this.loadStats();
  }

  onDisconnect(): void {
    const cluster = this.clusterSvc.activeCluster();
    if (cluster) this.clusterSvc.disconnect(cluster.id);
  }

  onKeySelected(key: EtcdKey): void {
    this.selectedKey.set(key);
  }

  onKeyDeleted(key: string): void {
    if (this.selectedKey()?.key === key) this.selectedKey.set(null);
    this.loadStats();
  }

  onKeyArchived(key: string): void {
    if (this.selectedKey()?.key === key) this.selectedKey.set(null);
    this.loadStats();
  }

  onNewKey(): void {
    const newKey: EtcdKey = {
      key: '/',
      value: '',
      version: 0,
      createRevision: 0,
      modRevision: 0
    };
    this.selectedKey.set(newKey);
  }

  onKeySaved(key: EtcdKey): void {
    this.selectedKey.set(key);
    this.clusterSvc.showToast('success', `Key saved: ${key.key}`);
    this.loadStats();
  }

  onRefresh(): void {
    this.loadStats();
    this.clusterSvc.showToast('info', 'Refreshed');
  }

  onSearch(query: string): void {
    this.searchQuery.set(query);
  }

  onImported(): void {
    this.showImportModal.set(false);
    this.loadStats();
    this.clusterSvc.showToast('success', 'Import completed');
  }

  showVersions(key: EtcdKey): void {
    this.versionsKey.set(key);
  }

  onRestoreVersion(data: { key: EtcdKey; value: string }): void {
    this.etcdSvc.putKey(data.key.key, data.value).subscribe(() => {
      this.versionsKey.set(null);
      this.clusterSvc.showToast('success', 'Version restored');
    });
  }

  toastIcon(type: string): string {
    const icons: Record<string, string> = { success: '✓', error: '✕', info: 'ℹ', warning: '⚠' };
    return icons[type] || 'ℹ';
  }
}
