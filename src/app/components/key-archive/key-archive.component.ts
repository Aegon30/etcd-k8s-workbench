import { Component, Input, Output, EventEmitter, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EtcdService } from '../../services/etcd.service';
import { ClusterService } from '../../services/cluster.service';
import { EtcdKey, KubernetesCluster } from '../../models/models';

@Component({
  selector: 'app-key-archive',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="archive-view">
      <div class="archive-header">
        <button class="btn btn-ghost btn-sm" (click)="back.emit()">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
          Back to Keys
        </button>
        <div class="archive-title">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/>
            <line x1="10" y1="12" x2="14" y2="12"/>
          </svg>
          Archive
          <span class="archive-count">{{ archivedKeys().length }}</span>
        </div>
        <div class="archive-actions">
          <div class="search-wrap" style="width: 240px">
            <svg class="search-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
            <input type="text" [(ngModel)]="searchQuery" placeholder="Search archived keys..." class="search-input" style="font-size:12px" />
          </div>
        </div>
      </div>

      <div class="archive-body">
        @if (loading()) {
          <div class="loading-state">
            <span class="spinner"></span>
            Loading archived keys...
          </div>
        } @else if (filteredKeys().length === 0) {
          <div class="empty-state">
            <div class="empty-icon">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" style="opacity:0.3">
                <polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/>
                <line x1="10" y1="12" x2="14" y2="12"/>
              </svg>
            </div>
            <h4>{{ searchQuery ? 'No archived keys match' : 'Archive is empty' }}</h4>
            <p>{{ searchQuery ? 'Try a different search' : 'Archive keys to preserve them without deleting' }}</p>
          </div>
        } @else {
          <div class="archive-table-wrap">
            <table class="data-table archive-table">
              <thead>
                <tr>
                  <th>Key</th>
                  <th>Value</th>
                  <th>Version</th>
                  <th>Archived</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (key of filteredKeys(); track key.key) {
                  <tr>
                    <td>
                      <div class="archive-key">
                        <span class="mono-cell">{{ key.key }}</span>
                      </div>
                    </td>
                    <td>
                      <span class="mono-cell value-preview">{{ getPreview(key.value) }}</span>
                    </td>
                    <td>
                      <span class="version-pill">v{{ key.version }}</span>
                    </td>
                    <td>
                      <span class="archive-date">{{ formatDate(key.archivedAt) }}</span>
                    </td>
                    <td>
                      <div class="action-btns">
                        <button class="btn btn-secondary btn-sm" (click)="onUnarchive(key)" data-tooltip="Restore to active">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3.51"/>
                          </svg>
                          Restore
                        </button>
                        <button class="btn btn-ghost btn-icon btn-sm" (click)="onView(key)" data-tooltip="View key">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                            <circle cx="12" cy="12" r="3"/>
                          </svg>
                        </button>
                        <button class="btn btn-danger btn-sm" (click)="onPermanentDelete(key)" data-tooltip="Delete permanently">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                          </svg>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Bulk actions bar -->
          <div class="bulk-bar">
            <span class="bulk-info">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>
              </svg>
              {{ filteredKeys().length }} archived keys · Right-click any active key to archive it
            </span>
            <div class="bulk-actions">
              <button class="btn btn-secondary btn-sm" (click)="exportArchive()">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
                Export Archive
              </button>
              <button class="btn btn-danger btn-sm" (click)="clearAll()" [disabled]="filteredKeys().length === 0">
                Clear All
              </button>
            </div>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .archive-view {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: var(--bg-app);
    }

    .archive-header {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 10px 16px;
      border-bottom: 1px solid var(--border);
      background: var(--bg-panel);
      flex-shrink: 0;
    }

    .archive-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 15px;
      font-weight: 600;
      color: var(--text-primary);

      .archive-count {
        background: var(--accent-orange-subtle);
        color: var(--text-warning);
        font-size: 11px;
        font-weight: 600;
        padding: 1px 7px;
        border-radius: 10px;
      }
    }

    .archive-actions {
      margin-left: auto;

      .search-wrap {
        position: relative;

        .search-icon {
          position: absolute;
          left: 8px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--text-muted);
          pointer-events: none;
        }

        input {
          padding-left: 28px;
          height: 30px;
          background: var(--bg-surface);
        }
      }
    }

    .archive-body {
      flex: 1;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .loading-state {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 24px;
      font-size: 12px;
      color: var(--text-secondary);
    }

    .archive-table-wrap {
      flex: 1;
      overflow: auto;
    }

    .archive-table {
      .archive-key .mono-cell {
        max-width: 300px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        display: block;
      }

      .value-preview {
        max-width: 200px;
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .archive-date {
        font-size: 11px;
        color: var(--text-muted);
      }
    }

    .action-btns {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .bulk-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 16px;
      border-top: 1px solid var(--border);
      background: var(--bg-surface);
      flex-shrink: 0;

      .bulk-info {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 11px;
        color: var(--text-muted);

        svg { color: var(--accent-blue); }
      }

      .bulk-actions {
        display: flex;
        gap: 8px;
      }
    }
  `]
})
export class KeyArchiveComponent implements OnInit {
  @Input() cluster!: KubernetesCluster;
  @Output() back = new EventEmitter<void>();
  @Output() keySelected = new EventEmitter<EtcdKey>();

  private etcdSvc = inject(EtcdService);
  private clusterSvc = inject(ClusterService);

  loading = signal(true);
  archivedKeys = signal<EtcdKey[]>([]);
  searchQuery = '';

  filteredKeys = (() => {
    return this.archivedKeys().filter(k =>
      !this.searchQuery || k.key.toLowerCase().includes(this.searchQuery.toLowerCase())
    );
  }) as unknown as () => EtcdKey[];

  ngOnInit(): void { this.loadArchive(); }

  loadArchive(): void {
    this.loading.set(true);
    this.etcdSvc.getArchivedKeys().subscribe({
      next: (keys) => { this.archivedKeys.set(keys); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }

  // computed getter workaround for non-signal filtering
  get filteredKeysComputed(): EtcdKey[] {
    const q = this.searchQuery.toLowerCase();
    return this.archivedKeys().filter(k => !q || k.key.toLowerCase().includes(q));
  }

  onUnarchive(key: EtcdKey): void {
    this.etcdSvc.unarchiveKey(key.key).subscribe(() => {
      this.clusterSvc.showToast('success', `Restored: ${key.key}`);
      this.loadArchive();
    });
  }

  onView(key: EtcdKey): void {
    this.keySelected.emit(key);
  }

  onPermanentDelete(key: EtcdKey): void {
    if (!confirm(`Permanently delete "${key.key}"? This cannot be undone.`)) return;
    this.etcdSvc.deleteKey(key.key).subscribe(() => {
      this.clusterSvc.showToast('success', `Permanently deleted: ${key.key}`);
      this.loadArchive();
    });
  }

  exportArchive(): void {
    const data = this.archivedKeys().reduce((acc: Record<string, string>, k) => {
      acc[k.key] = k.value;
      return acc;
    }, {});
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `etcd-archive-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.clusterSvc.showToast('success', 'Archive exported');
  }

  clearAll(): void {
    if (!confirm(`Permanently delete all ${this.archivedKeys().length} archived keys?`)) return;
    const keys = this.archivedKeys();
    let remaining = keys.length;
    for (const key of keys) {
      this.etcdSvc.deleteKey(key.key).subscribe(() => {
        remaining--;
        if (remaining === 0) {
          this.archivedKeys.set([]);
          this.clusterSvc.showToast('success', 'Archive cleared');
        }
      });
    }
  }

  getPreview(value: string): string {
    if (!value) return '(empty)';
    return value.length > 50 ? value.slice(0, 50) + '…' : value;
  }

  formatDate(d?: Date): string {
    if (!d) return '—';
    return new Date(d).toLocaleString(undefined, {
      month: 'short', day: 'numeric', year: 'numeric'
    });
  }
}
