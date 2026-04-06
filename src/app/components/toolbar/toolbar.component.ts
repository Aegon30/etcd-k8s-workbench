import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { KubernetesCluster } from '../../models/models';

@Component({
  selector: 'app-toolbar',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="toolbar">
      <!-- Left: cluster info -->
      <div class="toolbar-left">
        @if (cluster) {
          <div class="cluster-bar">
            <span class="status-dot" [class]="cluster.status === 'connected' ? 'online' : 'offline'"></span>
            <span class="cluster-name">{{ cluster.name }}</span>
            <span class="sep">/</span>
            <span class="ns-tag">{{ cluster.namespace }}</span>
            @if (stats) {
              <span class="sep">·</span>
              <span class="stat-item">
                <span class="stat-val">{{ stats.totalKeys }}</span> keys
              </span>
              <span class="sep">·</span>
              <span class="stat-item">
                rev <span class="stat-val">{{ stats.currentRevision }}</span>
              </span>
              <span class="sep">·</span>
              <span class="badge" [ngClass]="{
                'badge-green': stats.clusterHealth === 'healthy',
                'badge-orange': stats.clusterHealth === 'degraded',
                'badge-red': stats.clusterHealth === 'unhealthy'
              }">{{ stats.clusterHealth }}</span>
            }
          </div>
        } @else {
          <div class="toolbar-title">
            <svg width="14" height="14" viewBox="0 0 48 48" fill="none">
              <path d="M24 4L42 14V34L24 44L6 34V14L24 4Z" stroke="#388bfd" stroke-width="3" fill="none"/>
              <circle cx="24" cy="24" r="5" fill="#388bfd"/>
            </svg>
            Etcd K8s Workbench
          </div>
        }
      </div>

      <!-- Center: search -->
      <div class="toolbar-center">
        @if (cluster) {
          <div class="search-wrap">
            <svg class="search-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
            <input
              type="text"
              placeholder="Search keys..."
              [(ngModel)]="searchValue"
              (ngModelChange)="searchChange.emit($event)"
              class="search-input"
            />
            @if (searchValue) {
              <button class="clear-btn" (click)="clearSearch()">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            }
          </div>
        }
      </div>

      <!-- Right: actions -->
      <div class="toolbar-right">
        @if (cluster) {
          <button class="btn btn-ghost" (click)="refreshClicked.emit()" data-tooltip="Refresh">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
            </svg>
          </button>

          <button class="btn btn-secondary" (click)="importClicked.emit()">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
            Import JSON
          </button>

          <button class="btn btn-secondary" (click)="archiveClicked.emit()">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/>
            </svg>
            Archive
          </button>

          <div class="divider-v"></div>

          <button class="btn btn-danger" (click)="disconnectClicked.emit()">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            Disconnect
          </button>
        }
      </div>
    </div>
  `,
  styles: [`
    .toolbar {
      height: var(--toolbar-height);
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 0 16px;
      background: var(--bg-panel);
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
    }

    .toolbar-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .toolbar-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      font-weight: 600;
      color: var(--text-primary);
    }

    .cluster-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      color: var(--text-secondary);
      white-space: nowrap;

      .cluster-name {
        font-weight: 600;
        color: var(--text-primary);
      }

      .sep { color: var(--text-muted); }

      .ns-tag {
        font-family: var(--font-mono);
        font-size: 11px;
        background: var(--bg-surface-2);
        border: 1px solid var(--border);
        border-radius: var(--radius-sm);
        padding: 1px 6px;
        color: var(--text-secondary);
      }

      .stat-item { font-size: 11px; }
      .stat-val { font-weight: 600; color: var(--text-primary); }
    }

    .toolbar-center {
      flex: 1;
      display: flex;
      justify-content: center;
      max-width: 480px;
      margin: 0 auto;
    }

    .search-wrap {
      position: relative;
      width: 100%;

      .search-icon {
        position: absolute;
        left: 10px;
        top: 50%;
        transform: translateY(-50%);
        color: var(--text-muted);
        pointer-events: none;
      }

      .search-input {
        padding-left: 32px;
        padding-right: 32px;
        height: 32px;
        font-size: 12px;
        background: var(--bg-surface);
      }

      .clear-btn {
        position: absolute;
        right: 8px;
        top: 50%;
        transform: translateY(-50%);
        background: transparent;
        border: none;
        color: var(--text-muted);
        cursor: pointer;
        padding: 2px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: var(--radius-sm);

        &:hover { color: var(--text-primary); background: var(--bg-hover); }
      }
    }

    .toolbar-right {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-left: auto;
    }

    .divider-v {
      width: 1px;
      height: 20px;
      background: var(--border);
      margin: 0 4px;
    }
  `]
})
export class ToolbarComponent {
  @Input() cluster: KubernetesCluster | null = null;
  @Input() stats: any = null;
  @Output() importClicked = new EventEmitter<void>();
  @Output() archiveClicked = new EventEmitter<void>();
  @Output() refreshClicked = new EventEmitter<void>();
  @Output() disconnectClicked = new EventEmitter<void>();
  @Output() searchChange = new EventEmitter<string>();

  searchValue = '';

  clearSearch(): void {
    this.searchValue = '';
    this.searchChange.emit('');
  }
}
