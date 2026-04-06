import { Component, Input, Output, EventEmitter, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EtcdService } from '../../services/etcd.service';
import { EtcdKey, EtcdKeyVersion } from '../../models/models';

@Component({
  selector: 'app-key-versions',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="overlay" (click)="onBackdrop($event)">
      <div class="modal versions-modal">
        <div class="modal-header">
          <div class="modal-title-wrap">
            <h3>Version History</h3>
            <span class="key-path-badge">{{ etcdKey.key }}</span>
          </div>
          <button class="btn btn-ghost btn-icon" (click)="closed.emit()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>

        <div class="modal-body versions-body">
          @if (loading()) {
            <div class="loading-versions">
              <span class="spinner"></span>
              Loading version history...
            </div>
          } @else if (versions().length === 0) {
            <div class="empty-state">
              <h4>No version history</h4>
              <p>This key has only one version</p>
            </div>
          } @else {
            <div class="versions-layout">
              <!-- Version list -->
              <div class="version-list">
                <div class="version-list-header">{{ versions().length }} versions</div>
                @for (v of versions(); track v.modRevision) {
                  <div class="version-item" [class.selected]="selectedVersion()?.modRevision === v.modRevision"
                       (click)="selectVersion(v)">
                    <div class="version-num">
                      <span class="v-badge">v{{ v.version }}</span>
                      @if (v.version === etcdKey.version) {
                        <span class="current-badge">current</span>
                      }
                    </div>
                    <div class="version-meta">
                      <span class="rev-num">rev {{ v.modRevision }}</span>
                      @if (v.modifiedAt) {
                        <span class="v-date">{{ formatDate(v.modifiedAt) }}</span>
                      }
                    </div>
                  </div>
                }
              </div>

              <!-- Version diff/content -->
              <div class="version-content">
                @if (selectedVersion()) {
                  <div class="version-content-header">
                    <div class="v-header-left">
                      <span class="v-badge">v{{ selectedVersion()!.version }}</span>
                      <span class="rev-num">Revision {{ selectedVersion()!.modRevision }}</span>
                    </div>
                    <div class="v-header-right">
                      <button class="btn btn-secondary btn-sm" (click)="copyVersion()">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                        </svg>
                        Copy
                      </button>
                      @if (selectedVersion()!.version !== etcdKey.version) {
                        <button class="btn btn-primary btn-sm" (click)="onRestore()">
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3.51"/>
                          </svg>
                          Restore This Version
                        </button>
                      }
                    </div>
                  </div>

                  <div class="version-value-wrap">
                    @if (showDiff() && compareVersion()) {
                      <div class="diff-view">
                        <div class="diff-header">
                          <span class="diff-label old">v{{ compareVersion()!.version }} (old)</span>
                          <span class="diff-label new">v{{ selectedVersion()!.version }} (selected)</span>
                        </div>
                        <div class="diff-content">
                          <div class="diff-col">
                            <pre class="diff-text old">{{ compareVersion()!.value }}</pre>
                          </div>
                          <div class="diff-col">
                            <pre class="diff-text new">{{ selectedVersion()!.value }}</pre>
                          </div>
                        </div>
                      </div>
                    } @else {
                      <div class="version-code-wrap">
                        <pre class="version-code">{{ selectedVersion()!.value }}</pre>
                      </div>
                    }
                  </div>

                  <div class="diff-toggle">
                    <label class="toggle-label">
                      <input type="checkbox" [(ngModel)]="showDiffBool" (change)="showDiff.set(showDiffBool)" />
                      Show diff with current version
                    </label>
                  </div>
                } @else {
                  <div class="empty-state">
                    <p>Select a version to view its content</p>
                  </div>
                }
              </div>
            </div>
          }
        </div>

        <div class="modal-footer">
          <button class="btn btn-secondary" (click)="closed.emit()">Close</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .versions-modal {
      max-width: 800px;
      width: 95vw;
    }

    .modal-title-wrap {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .key-path-badge {
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--text-secondary);
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      padding: 2px 8px;
      max-width: 300px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .versions-body {
      height: 480px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .loading-versions {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 24px;
      font-size: 12px;
      color: var(--text-secondary);
    }

    .versions-layout {
      display: flex;
      height: 100%;
      gap: 0;
      overflow: hidden;
    }

    .version-list {
      width: 200px;
      border-right: 1px solid var(--border);
      overflow-y: auto;
      flex-shrink: 0;

      .version-list-header {
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        color: var(--text-muted);
        font-weight: 600;
        padding: 8px 12px;
        border-bottom: 1px solid var(--border);
        background: var(--bg-surface);
      }
    }

    .version-item {
      padding: 10px 12px;
      cursor: pointer;
      border-bottom: 1px solid var(--border-muted);
      transition: background var(--transition);

      &:hover { background: var(--bg-hover); }
      &.selected { background: var(--accent-blue-subtle); }
    }

    .version-num {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 4px;
    }

    .v-badge {
      background: var(--accent-purple-subtle);
      color: var(--accent-purple);
      font-size: 11px;
      font-weight: 600;
      padding: 1px 6px;
      border-radius: 10px;
    }

    .current-badge {
      font-size: 9px;
      background: var(--accent-green-subtle);
      color: var(--text-success);
      padding: 1px 5px;
      border-radius: 10px;
      font-weight: 600;
      text-transform: uppercase;
    }

    .version-meta {
      display: flex;
      flex-direction: column;
      gap: 2px;

      .rev-num {
        font-size: 10px;
        color: var(--text-muted);
        font-family: var(--font-mono);
      }

      .v-date {
        font-size: 10px;
        color: var(--text-muted);
      }
    }

    .version-content {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .version-content-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 12px;
      border-bottom: 1px solid var(--border);
      background: var(--bg-surface);
      flex-shrink: 0;

      .v-header-left, .v-header-right {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .rev-num { font-size: 11px; color: var(--text-muted); font-family: var(--font-mono); }
    }

    .version-value-wrap {
      flex: 1;
      overflow: auto;
      background: #0d1117;
    }

    .version-code-wrap {
      height: 100%;
      padding: 12px;

      .version-code {
        font-family: var(--font-mono);
        font-size: 12px;
        line-height: 1.7;
        color: #e6edf3;
        margin: 0;
        white-space: pre-wrap;
        word-break: break-all;
      }
    }

    .diff-view {
      height: 100%;
      display: flex;
      flex-direction: column;

      .diff-header {
        display: flex;
        border-bottom: 1px solid var(--border);

        .diff-label {
          flex: 1;
          padding: 6px 12px;
          font-size: 11px;
          font-weight: 600;
          text-align: center;

          &.old { background: rgba(218,54,51,0.1); color: var(--text-danger); border-right: 1px solid var(--border); }
          &.new { background: rgba(46,160,67,0.1); color: var(--text-success); }
        }
      }

      .diff-content {
        display: flex;
        flex: 1;
        overflow: auto;

        .diff-col {
          flex: 1;
          overflow: auto;

          &:first-child { border-right: 1px solid var(--border); }
        }

        .diff-text {
          font-family: var(--font-mono);
          font-size: 11px;
          line-height: 1.7;
          margin: 0;
          padding: 10px;
          white-space: pre-wrap;
          word-break: break-all;
          color: #e6edf3;

          &.old { background: rgba(218,54,51,0.05); }
          &.new { background: rgba(46,160,67,0.05); }
        }
      }
    }

    .diff-toggle {
      padding: 8px 12px;
      border-top: 1px solid var(--border);
      background: var(--bg-surface);
      flex-shrink: 0;

      .toggle-label {
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
        font-size: 12px;
        color: var(--text-secondary);
        margin: 0;
        font-weight: 400;

        input { width: auto; }
      }
    }
  `]
})
export class KeyVersionsComponent implements OnInit {
  @Input() etcdKey!: EtcdKey;
  @Output() closed = new EventEmitter<void>();
  @Output() restore = new EventEmitter<{ key: EtcdKey; value: string }>();

  private etcdSvc = inject(EtcdService);

  loading = signal(true);
  versions = signal<EtcdKeyVersion[]>([]);
  selectedVersion = signal<EtcdKeyVersion | null>(null);
  showDiff = signal(false);
  showDiffBool = false;

  compareVersion = signal<EtcdKeyVersion | null>(null);

  ngOnInit(): void {
    this.etcdSvc.getKeyVersions(this.etcdKey.key).subscribe({
      next: (v) => {
        this.versions.set(v);
        if (v.length > 0) this.selectedVersion.set(v[0]);
        if (v.length > 1) this.compareVersion.set(v[1]);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  selectVersion(v: EtcdKeyVersion): void {
    const current = this.selectedVersion();
    this.compareVersion.set(current);
    this.selectedVersion.set(v);
  }

  copyVersion(): void {
    const v = this.selectedVersion();
    if (v) navigator.clipboard.writeText(v.value);
  }

  onRestore(): void {
    const v = this.selectedVersion();
    if (v) this.restore.emit({ key: this.etcdKey, value: v.value });
  }

  formatDate(d: Date): string {
    return new Date(d).toLocaleString(undefined, {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  }

  onBackdrop(e: MouseEvent): void {
    if ((e.target as HTMLElement).classList.contains('overlay')) this.closed.emit();
  }
}
