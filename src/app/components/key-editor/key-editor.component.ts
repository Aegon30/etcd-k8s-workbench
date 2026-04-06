import {
  Component, Input, Output, EventEmitter, OnChanges, SimpleChanges,
  signal, computed, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EtcdService } from '../../services/etcd.service';
import { ClusterService } from '../../services/cluster.service';
import { EtcdKey } from '../../models/models';

type ValueFormat = 'text' | 'json' | 'yaml' | 'base64';

@Component({
  selector: 'app-key-editor',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="key-editor">
      <!-- Editor header -->
      <div class="editor-header">
        <div class="editor-breadcrumb">
          @for (segment of keySegments(); track $index; let last = $last) {
            <span class="seg" [class.last]="last">{{ segment }}</span>
            @if (!last) { <span class="sep">/</span> }
          }
        </div>
        <div class="editor-actions">
          <button class="btn btn-ghost btn-sm" (click)="versionsRequested.emit(etcdKey)" data-tooltip="View version history">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
            </svg>
            History
          </button>
          <button class="btn btn-ghost btn-icon" (click)="closed.emit()" data-tooltip="Close">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
      </div>

      <!-- Key metadata strip -->
      <div class="meta-strip">
        <div class="meta-item">
          <span class="meta-label">Version</span>
          <span class="version-pill">v{{ etcdKey.version }}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Create Rev</span>
          <span class="meta-val mono">{{ etcdKey.createRevision }}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Mod Rev</span>
          <span class="meta-val mono">{{ etcdKey.modRevision }}</span>
        </div>
        @if (etcdKey.ttl) {
          <div class="meta-item">
            <span class="meta-label">TTL</span>
            <span class="meta-val">{{ etcdKey.ttl }}s</span>
          </div>
        }
        <div class="meta-spacer"></div>
        <div class="meta-item">
          <span class="meta-label">Size</span>
          <span class="meta-val">{{ valueBytes() }} bytes</span>
        </div>
      </div>

      <!-- Key name editor -->
      <div class="key-name-row">
        <div class="key-name-label">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>
          </svg>
          Key
        </div>
        <input type="text" [(ngModel)]="editKey" class="key-input" [class.modified]="editKey !== etcdKey.key" />
      </div>

      <!-- Value editor -->
      <div class="value-section">
        <div class="value-toolbar">
          <span class="value-label">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
            </svg>
            Value
          </span>
          <div class="format-tabs">
            @for (fmt of formats; track fmt) {
              <button class="fmt-tab" [class.active]="valueFormat() === fmt" (click)="setFormat(fmt)">{{ fmt }}</button>
            }
          </div>
          <button class="btn btn-ghost btn-sm" (click)="formatJson()" [disabled]="valueFormat() !== 'json'">
            Format
          </button>
          <button class="btn btn-ghost btn-sm" (click)="copyValue()">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
            </svg>
            Copy
          </button>
        </div>

        <div class="code-editor-wrap">
          <div class="line-numbers">
            @for (n of lineNumbers(); track n) {
              <span>{{ n }}</span>
            }
          </div>
          <textarea
            class="code-area"
            [(ngModel)]="editValue"
            (ngModelChange)="onValueChange()"
            [class.json-mode]="valueFormat() === 'json'"
            spellcheck="false"
            autocomplete="off"
            autocorrect="off"
            autocapitalize="off"
          ></textarea>
        </div>

        @if (jsonError()) {
          <div class="json-error">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            {{ jsonError() }}
          </div>
        }
      </div>

      <!-- TTL row -->
      <div class="ttl-row">
        <label class="ttl-label">
          <input type="checkbox" [(ngModel)]="hasTTL" />
          Set TTL (seconds)
        </label>
        @if (hasTTL) {
          <input type="number" [(ngModel)]="ttlValue" min="1" placeholder="e.g. 3600" class="ttl-input" />
        }
      </div>

      <!-- Footer actions -->
      <div class="editor-footer">
        <div class="footer-left">
          @if (isDirty()) {
            <span class="unsaved-badge">
              <span class="dot"></span>
              Unsaved changes
            </span>
          }
        </div>
        <div class="footer-right">
          <button class="btn btn-ghost" (click)="onDiscard()" [disabled]="!isDirty()">Discard</button>
          <button class="btn btn-danger" (click)="onDelete()">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
            </svg>
            Delete
          </button>
          <button class="btn btn-primary" (click)="onSave()" [disabled]="saving() || !!jsonError()">
            @if (saving()) {
              <span class="spinner"></span>
              Saving...
            } @else {
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>
              </svg>
              Save
            }
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .key-editor {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: var(--bg-app);
      overflow: hidden;
    }

    .editor-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 16px;
      border-bottom: 1px solid var(--border);
      background: var(--bg-panel);
      flex-shrink: 0;
    }

    .editor-breadcrumb {
      display: flex;
      align-items: center;
      gap: 2px;
      font-family: var(--font-mono);
      font-size: 12px;
      overflow: hidden;

      .seg {
        color: var(--text-secondary);
        white-space: nowrap;
        &.last { color: var(--text-primary); font-weight: 500; }
      }

      .sep { color: var(--text-muted); }
    }

    .editor-actions {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .meta-strip {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 6px 16px;
      background: var(--bg-surface);
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
      flex-wrap: wrap;
    }

    .meta-item {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .meta-label {
      font-size: 10px;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.4px;
      font-weight: 500;
    }

    .meta-val {
      font-size: 11px;
      color: var(--text-secondary);

      &.mono { font-family: var(--font-mono); }
    }

    .meta-spacer { flex: 1; }

    .key-name-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 16px;
      border-bottom: 1px solid var(--border);
      background: var(--bg-panel);
      flex-shrink: 0;

      .key-name-label {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 11px;
        font-weight: 600;
        color: var(--text-muted);
        text-transform: uppercase;
        letter-spacing: 0.4px;
        white-space: nowrap;
        flex-shrink: 0;

        svg { color: var(--accent-blue); }
      }

      .key-input {
        font-family: var(--font-mono);
        font-size: 12px;
        background: var(--bg-surface);
        height: 30px;

        &.modified { border-color: var(--accent-orange); }
      }
    }

    .value-section {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .value-toolbar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 16px;
      border-bottom: 1px solid var(--border);
      background: var(--bg-panel);
      flex-shrink: 0;

      .value-label {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 11px;
        font-weight: 600;
        color: var(--text-muted);
        text-transform: uppercase;
        letter-spacing: 0.4px;

        svg { color: var(--accent-purple); }
      }
    }

    .format-tabs {
      display: flex;
      background: var(--bg-surface);
      border-radius: var(--radius-sm);
      border: 1px solid var(--border);
      padding: 2px;
      margin-right: auto;
    }

    .fmt-tab {
      padding: 3px 8px;
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      background: transparent;
      border: none;
      border-radius: 3px;
      color: var(--text-muted);
      cursor: pointer;
      transition: all var(--transition);

      &.active { background: var(--bg-surface-2); color: var(--text-primary); }
    }

    .code-editor-wrap {
      flex: 1;
      display: flex;
      overflow: hidden;
      background: #0d1117;
    }

    .line-numbers {
      display: flex;
      flex-direction: column;
      padding: 12px 8px;
      background: #0d1117;
      border-right: 1px solid var(--border);
      user-select: none;
      flex-shrink: 0;
      min-width: 40px;
      text-align: right;

      span {
        font-family: var(--font-mono);
        font-size: 11px;
        color: var(--text-muted);
        line-height: 1.7;
        height: 18.7px;
      }
    }

    .code-area {
      flex: 1;
      padding: 12px;
      font-family: var(--font-mono);
      font-size: 12px;
      line-height: 1.7;
      background: #0d1117;
      color: #e6edf3;
      border: none;
      resize: none;
      outline: none;
      border-radius: 0;
      box-shadow: none;
      tab-size: 2;
      white-space: pre;
      overflow-wrap: normal;
      overflow-x: auto;

      &.json-mode { color: #79c0ff; }
    }

    .json-error {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      background: var(--accent-red-subtle);
      color: var(--text-danger);
      font-size: 11px;
      flex-shrink: 0;

      svg { flex-shrink: 0; }
    }

    .ttl-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 16px;
      border-top: 1px solid var(--border);
      background: var(--bg-panel);
      flex-shrink: 0;

      .ttl-label {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        color: var(--text-secondary);
        cursor: pointer;
        margin: 0;

        input[type="checkbox"] {
          width: auto;
          cursor: pointer;
        }
      }

      .ttl-input {
        width: 120px;
        height: 28px;
        font-size: 12px;
      }
    }

    .editor-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 16px;
      background: var(--bg-panel);
      border-top: 1px solid var(--border);
      flex-shrink: 0;

      .footer-right { display: flex; align-items: center; gap: 8px; }
      .footer-left { display: flex; align-items: center; }
    }

    .unsaved-badge {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      color: var(--text-warning);

      .dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--text-warning);
        animation: pulse 1.5s infinite;
      }
    }
  `]
})
export class KeyEditorComponent implements OnChanges {
  @Input() etcdKey!: EtcdKey;
  @Output() saved = new EventEmitter<EtcdKey>();
  @Output() closed = new EventEmitter<void>();
  @Output() versionsRequested = new EventEmitter<EtcdKey>();

  private etcdSvc = inject(EtcdService);
  private clusterSvc = inject(ClusterService);

  editKey = '';
  editValue = '';
  hasTTL = false;
  ttlValue = 3600;
  saving = signal(false);
  valueFormat = signal<ValueFormat>('text');
  jsonError = signal('');
  formats: ValueFormat[] = ['text', 'json', 'yaml', 'base64'];

  keySegments = computed(() => {
    return this.editKey.split('/').filter(Boolean);
  });

  valueBytes = computed(() => {
    return new TextEncoder().encode(this.editValue).length;
  });

  lineNumbers = computed(() => {
    const lines = (this.editValue || '').split('\n').length;
    return Array.from({ length: Math.max(lines, 1) }, (_, i) => i + 1);
  });

  isDirty = computed(() => {
    return this.editKey !== this.etcdKey?.key || this.editValue !== this.etcdKey?.value;
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['etcdKey'] && this.etcdKey) {
      this.editKey = this.etcdKey.key;
      this.editValue = this.etcdKey.value;
      this.hasTTL = !!this.etcdKey.ttl;
      this.ttlValue = this.etcdKey.ttl || 3600;
      this.jsonError.set('');
      this.autoDetectFormat();
    }
  }

  autoDetectFormat(): void {
    const v = this.editValue.trim();
    if ((v.startsWith('{') || v.startsWith('[')) && this.isValidJson(v)) {
      this.valueFormat.set('json');
    } else {
      this.valueFormat.set('text');
    }
  }

  setFormat(fmt: ValueFormat): void {
    this.valueFormat.set(fmt);
    if (fmt === 'json') this.validateJson(this.editValue);
    else this.jsonError.set('');
  }

  onValueChange(): void {
    if (this.valueFormat() === 'json') {
      this.validateJson(this.editValue);
    }
  }

  validateJson(val: string): void {
    if (!val.trim()) { this.jsonError.set(''); return; }
    try {
      JSON.parse(val);
      this.jsonError.set('');
    } catch (e: any) {
      this.jsonError.set(e.message);
    }
  }

  isValidJson(val: string): boolean {
    try { JSON.parse(val); return true; } catch { return false; }
  }

  formatJson(): void {
    try {
      const parsed = JSON.parse(this.editValue);
      this.editValue = JSON.stringify(parsed, null, 2);
      this.jsonError.set('');
    } catch (e: any) {
      this.jsonError.set(e.message);
    }
  }

  copyValue(): void {
    navigator.clipboard.writeText(this.editValue);
    this.clusterSvc.showToast('info', 'Value copied to clipboard');
  }

  onDiscard(): void {
    this.editKey = this.etcdKey.key;
    this.editValue = this.etcdKey.value;
    this.jsonError.set('');
  }

  onSave(): void {
    if (!this.editKey.trim()) {
      this.clusterSvc.showToast('error', 'Key name cannot be empty');
      return;
    }
    this.saving.set(true);
    this.etcdSvc.putKey(this.editKey, this.editValue, this.hasTTL ? this.ttlValue : undefined)
      .subscribe({
        next: () => {
          this.saving.set(false);
          const updated: EtcdKey = {
            ...this.etcdKey,
            key: this.editKey,
            value: this.editValue,
            version: this.etcdKey.version + 1,
            modRevision: this.etcdKey.modRevision + 1
          };
          this.saved.emit(updated);
        },
        error: (e) => {
          this.saving.set(false);
          this.clusterSvc.showToast('error', 'Failed to save key');
        }
      });
  }

  onDelete(): void {
    if (!confirm(`Delete key "${this.etcdKey.key}"?`)) return;
    this.etcdSvc.deleteKey(this.etcdKey.key).subscribe(() => {
      this.clusterSvc.showToast('success', `Deleted: ${this.etcdKey.key}`);
      this.closed.emit();
    });
  }
}
