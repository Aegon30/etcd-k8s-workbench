import { Component, Output, EventEmitter, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EtcdService } from '../../services/etcd.service';
import { ClusterService } from '../../services/cluster.service';
import { ImportPayload } from '../../models/models';

interface ParsedKey { key: string; value: string; ttl?: number; valid: boolean; error?: string; }

@Component({
  selector: 'app-key-import',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="overlay" (click)="onBackdrop($event)">
      <div class="modal import-modal">
        <div class="modal-header">
          <h3>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
            Import JSON Keys
          </h3>
          <button class="btn btn-ghost btn-icon" (click)="cancelled.emit()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>

        <div class="modal-body">
          @if (step() === 1) {
            <!-- Step 1: Upload / paste JSON -->
            <div class="step-header">
              <div class="step-badge">1</div>
              <div>
                <h4>Upload or paste JSON</h4>
                <p>
  Supports flat format 
  <code>&#123;"key": "value"&#125;</code> 
  or array format 
  <code>[&#123;"key":"...", "value":"..."&#125;]</code>
</p>
              </div>
            </div>

            <!-- Drop zone -->
            <div class="drop-zone"
                 [class.drag-over]="dragOver()"
                 (dragover)="$event.preventDefault(); dragOver.set(true)"
                 (dragleave)="dragOver.set(false)"
                 (drop)="onDrop($event)">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="opacity:0.4">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
              </svg>
              <p>Drop JSON file here or <label class="file-link"><input type="file" accept=".json" (change)="onFileSelect($event)" style="display:none" />browse files</label></p>
            </div>

            <div class="or-divider">
              <span>or paste JSON</span>
            </div>

            <div class="json-paste-area">
              <textarea
                [(ngModel)]="jsonInput"
                placeholder='{"&#x2F;app&#x2F;config&#x2F;host": "localhost", "&#x2F;app&#x2F;config&#x2F;port": "8080"}'
                rows="8"
                class="code-area-sm"
                spellcheck="false"
              ></textarea>
            </div>

            @if (parseError()) {
              <div class="error-banner">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                {{ parseError() }}
              </div>
            }
          } @else if (step() === 2) {
            <!-- Step 2: Configure -->
            <div class="step-header">
              <div class="step-badge">2</div>
              <div>
                <h4>Configure import</h4>
                <p>Parsed {{ parsedKeys().length }} keys from your JSON</p>
              </div>
            </div>

            <div class="form-group">
              <label>Key Prefix (optional)</label>
              <input type="text" [(ngModel)]="prefix" placeholder="e.g. /myapp/" />
              <span class="field-hint">Will be prepended to all imported keys</span>
            </div>

            <div class="form-group">
              <label class="checkbox-label">
                <input type="checkbox" [(ngModel)]="overwrite" />
                Overwrite existing keys
              </label>
            </div>

            <!-- Preview table -->
            <div class="preview-table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Key</th>
                    <th>Value Preview</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  @for (k of parsedKeys().slice(0, 20); track k.key) {
                    <tr [class.invalid]="!k.valid">
                      <td class="mono-cell">{{ prefix }}{{ k.key }}</td>
                      <td class="mono-cell">{{ getPreview(k.value) }}</td>
                      <td>
                        @if (k.valid) {
                          <span class="badge badge-green">OK</span>
                        } @else {
                          <span class="badge badge-red">Error</span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
              @if (parsedKeys().length > 20) {
                <p class="more-keys">... and {{ parsedKeys().length - 20 }} more keys</p>
              }
            </div>
          } @else if (step() === 3) {
            <!-- Step 3: Result -->
            <div class="import-result">
              @if (importResult()) {
                <div>
                  <div class="result-icon" [class.success]="importResult()!.errors.length === 0">
                    @if (importResult()!.errors.length === 0) {
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
                      </svg>
                    } @else {
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                        <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
                      </svg>
                    }
                  </div>
                  <h4>Import {{ importResult()!.errors.length === 0 ? 'Successful' : 'Completed with warnings' }}</h4>
                  <div class="result-stats">
                    <div class="stat-card">
                      <span class="stat-num success">{{ importResult()!.imported }}</span>
                      <span class="stat-lbl">Imported</span>
                    </div>
                    <div class="stat-card">
                      <span class="stat-num warn">{{ importResult()!.skipped }}</span>
                      <span class="stat-lbl">Skipped</span>
                    </div>
                  </div>
                  @if (importResult()!.errors.length > 0) {
                    <div class="error-list">
                      @for (err of importResult()!.errors; track $index) {
                        <div class="err-item">{{ err }}</div>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          }
        </div>

        <div class="modal-footer">
          @if (step() === 1) {
            <button class="btn btn-secondary" (click)="cancelled.emit()">Cancel</button>
            <button class="btn btn-primary" (click)="onParse()" [disabled]="!jsonInput.trim()">
              Parse JSON
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            </button>
          } @else if (step() === 2) {
            <button class="btn btn-secondary" (click)="step.set(1)">Back</button>
            <button class="btn btn-secondary" (click)="cancelled.emit()">Cancel</button>
            <button class="btn btn-primary" (click)="onImport()" [disabled]="importing() || getValidKeyCount() === 0">
              @if (importing()) {
                <span class="spinner"></span>
                Importing...
              } @else {
                Import {{ getValidKeyCount() }} Keys
              }
            </button>
          } @else {
            <button class="btn btn-primary" (click)="imported.emit()">Done</button>
          }
        </div>
      </div>
    </div>
  `,
  styles: [`
    .import-modal { max-width: 640px; }

    .step-header {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      margin-bottom: 20px;

      .step-badge {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background: var(--accent-blue);
        color: #fff;
        font-size: 13px;
        font-weight: 600;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      h4 { font-size: 14px; font-weight: 600; color: var(--text-primary); margin-bottom: 4px; }
      p { font-size: 12px; color: var(--text-secondary); code { font-family: var(--font-mono); color: var(--accent-blue); } }
    }

    .drop-zone {
      border: 2px dashed var(--border);
      border-radius: var(--radius-lg);
      padding: 32px;
      text-align: center;
      cursor: pointer;
      transition: all var(--transition);
      color: var(--text-secondary);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;

      &.drag-over { border-color: var(--accent-blue); background: var(--accent-blue-subtle); }

      p { font-size: 13px; }

      .file-link {
        color: var(--accent-blue);
        cursor: pointer;
        text-decoration: underline;
        margin: 0;
      }
    }

    .or-divider {
      display: flex;
      align-items: center;
      gap: 12px;
      color: var(--text-muted);
      font-size: 11px;
      margin: 16px 0;

      &::before, &::after {
        content: '';
        flex: 1;
        height: 1px;
        background: var(--border);
      }
    }

    .code-area-sm {
      font-family: var(--font-mono);
      font-size: 11px;
      background: #0d1117;
      color: #e6edf3;
      border: 1px solid var(--border);
      resize: vertical;
      border-radius: var(--radius-md);
      min-height: 120px;
      line-height: 1.6;
      padding: 10px;

      &:focus { border-color: var(--accent-blue); }
    }

    .error-banner {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      background: var(--accent-red-subtle);
      border: 1px solid var(--accent-red);
      border-radius: var(--radius-md);
      color: var(--text-danger);
      font-size: 12px;
      margin-top: 12px;
    }

    .preview-table-wrap {
      max-height: 280px;
      overflow-y: auto;
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      margin-top: 12px;

      .more-keys {
        padding: 8px 12px;
        font-size: 11px;
        color: var(--text-muted);
        text-align: center;
        border-top: 1px solid var(--border);
      }
    }

    tr.invalid td { opacity: 0.5; }

    .field-hint { font-size: 11px; color: var(--text-muted); margin-top: 4px; display: block; }

    .checkbox-label {
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      font-size: 13px;
      color: var(--text-primary);
      margin: 0;
      font-weight: 400;

      input { width: auto; }
    }

    .import-result {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
      padding: 16px 0;

      .result-icon {
        color: var(--text-warning);
        &.success { color: var(--text-success); }
      }

      h4 { font-size: 16px; font-weight: 600; color: var(--text-primary); }
    }

    .result-stats {
      display: flex;
      gap: 16px;

      .stat-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        padding: 12px 24px;
        background: var(--bg-surface);
        border: 1px solid var(--border);
        border-radius: var(--radius-md);

        .stat-num {
          font-size: 24px;
          font-weight: 600;
          &.success { color: var(--text-success); }
          &.warn { color: var(--text-warning); }
        }

        .stat-lbl { font-size: 11px; color: var(--text-muted); }
      }
    }

    .error-list {
      width: 100%;
      max-height: 120px;
      overflow-y: auto;
      background: var(--accent-red-subtle);
      border-radius: var(--radius-md);
      padding: 8px;

      .err-item {
        font-size: 11px;
        color: var(--text-danger);
        font-family: var(--font-mono);
        padding: 2px 4px;
      }
    }
  `]
})
export class KeyImportComponent {
  @Output() imported = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  private etcdSvc = inject(EtcdService);
  private clusterSvc = inject(ClusterService);

  step = signal(1);
  dragOver = signal(false);
  importing = signal(false);
  jsonInput = '';
  prefix = '';
  overwrite = false;
  parsedKeys = signal<ParsedKey[]>([]);
  parseError = signal('');
  importResult = signal<{ imported: number; skipped: number; errors: string[] } | null>(null);

  onFileSelect(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => { this.jsonInput = e.target?.result as string; };
    reader.readAsText(file);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    const file = event.dataTransfer?.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => { this.jsonInput = e.target?.result as string; };
      reader.readAsText(file);
    }
  }

  onParse(): void {
    this.parseError.set('');
    try {
      const data = JSON.parse(this.jsonInput);
      const keys: ParsedKey[] = [];

      if (Array.isArray(data)) {
        for (const item of data) {
          if (typeof item === 'object' && item.key && item.value !== undefined) {
            keys.push({ key: item.key, value: String(item.value), ttl: item.ttl, valid: true });
          } else {
            keys.push({ key: JSON.stringify(item), value: '', valid: false, error: 'Invalid format' });
          }
        }
      } else if (typeof data === 'object') {
        for (const [k, v] of Object.entries(data)) {
          const value = typeof v === 'string' ? v : JSON.stringify(v);
          keys.push({ key: k, value, valid: true });
        }
      } else {
        this.parseError.set('JSON must be an object or array');
        return;
      }

      if (keys.length === 0) {
        this.parseError.set('No keys found in JSON');
        return;
      }

      this.parsedKeys.set(keys);
      this.step.set(2);
    } catch (e: any) {
      this.parseError.set('Invalid JSON: ' + e.message);
    }
  }

  onImport(): void {
    this.importing.set(true);
    const payload: ImportPayload = {
      keys: this.parsedKeys().filter(k => k.valid).map(k => ({ key: k.key, value: k.value, ttl: k.ttl })),
      format: 'flat',
      prefix: this.prefix || undefined,
      overwrite: this.overwrite
    };
    this.etcdSvc.importKeys(payload).subscribe({
      next: (result) => {
        this.importResult.set(result);
        this.importing.set(false);
        this.step.set(3);
      },
      error: () => {
        this.importing.set(false);
        this.clusterSvc.showToast('error', 'Import failed');
      }
    });
  }

  getPreview(value: string): string {
    if (!value) return '(empty)';
    return value.length > 40 ? value.slice(0, 40) + '…' : value;
  }

  getValidKeyCount(): number {
    return this.parsedKeys().filter(k => k.valid).length;
  }

  onBackdrop(e: MouseEvent): void {
    if ((e.target as HTMLElement).classList.contains('overlay')) this.cancelled.emit();
  }
}
