import {
  Component, Input, Output, EventEmitter, OnInit, OnChanges,
  SimpleChanges, signal, computed, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EtcdService } from '../../services/etcd.service';
import { ClusterService } from '../../services/cluster.service';
import { EtcdKey, KubernetesCluster } from '../../models/models';

interface TreeNode {
  segment: string;
  fullPath: string;
  isLeaf: boolean;
  children: TreeNode[];
  key?: EtcdKey;
  expanded: boolean;
  depth: number;
}

@Component({
  selector: 'app-key-browser',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="key-browser">
      <!-- Browser header -->
      <div class="browser-header">
        <div class="header-left">
          <button class="view-btn" [class.active]="viewMode() === 'tree'" (click)="viewMode.set('tree')" data-tooltip="Tree view">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/>
              <line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>
            </svg>
          </button>
          <button class="view-btn" [class.active]="viewMode() === 'list'" (click)="viewMode.set('list')" data-tooltip="List view">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/>
              <line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>
            </svg>
          </button>
          <span class="key-count">{{ displayedKeys().length }} keys</span>
        </div>
        <div class="header-right">
          <button class="btn btn-primary btn-sm" (click)="newKey.emit()">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 5v14M5 12h14"/></svg>
            New Key
          </button>
        </div>
      </div>

      <!-- Prefix filter -->
      <div class="prefix-bar">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
        </svg>
        <input type="text" [(ngModel)]="prefixFilter" (ngModelChange)="onPrefixChange()" placeholder="Filter by prefix, e.g. /app/" class="prefix-input" />
        @if (prefixFilter) {
          <button class="clear-prefix" (click)="prefixFilter = ''; onPrefixChange()">×</button>
        }
      </div>

      <!-- Content -->
      <div class="browser-content">
        @if (loading()) {
          <div class="loading-state">
            <span class="spinner"></span>
            <span>Loading keys...</span>
          </div>
        } @else if (displayedKeys().length === 0) {
          <div class="empty-state">
            <div class="empty-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-opacity="0.4">
                <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>
              </svg>
            </div>
            <h4>No keys found</h4>
            <p>{{ searchQuery ? 'No keys match your search' : 'This namespace has no keys yet' }}</p>
          </div>
        } @else if (viewMode() === 'tree') {
          <!-- Tree View -->
          <div class="tree-view">
            @for (node of treeNodes(); track node.fullPath) {
              <ng-container *ngTemplateOutlet="treeNodeTpl; context: { node: node }"></ng-container>
            }
          </div>
        } @else {
          <!-- List View -->
          <div class="list-view">
            @for (key of displayedKeys(); track key.key) {
              <div class="list-item" [class.selected]="selectedKey?.key === key.key"
                   (click)="keySelected.emit(key)"
                   (contextmenu)="onContextMenu($event, key)">
                <div class="list-item-key">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="opacity:0.5">
                    <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>
                  </svg>
                  <span class="key-text">{{ key.key }}</span>
                </div>
                <div class="list-item-meta">
                  <span class="version-pill">v{{ key.version }}</span>
                  <span class="key-value-preview">{{ getValuePreview(key.value) }}</span>
                </div>
              </div>
            }
          </div>
        }
      </div>
    </div>

    <!-- Tree node template -->
    <ng-template #treeNodeTpl let-node="node">
      <div class="tree-node" [style.paddingLeft.px]="node.depth * 16"
           [class.selected]="node.isLeaf && selectedKey?.key === node.key?.key"
           (click)="onTreeNodeClick(node)"
           (contextmenu)="node.isLeaf && node.key && onContextMenu($event, node.key)">
        <div class="tree-node-inner">
          @if (!node.isLeaf) {
            <button class="expand-btn" (click)="$event.stopPropagation(); toggleNode(node)">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
                   [style.transform]="node.expanded ? 'rotate(90deg)' : ''">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </button>
          } @else {
            <span class="leaf-icon">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>
              </svg>
            </span>
          }
          <span class="node-segment" [class.folder]="!node.isLeaf">{{ node.segment }}</span>
          @if (!node.isLeaf) {
            <span class="child-count">{{ countLeaves(node) }}</span>
          } @else if (node.key) {
            <span class="node-version">v{{ node.key.version }}</span>
          }
        </div>
      </div>
      @if (!node.isLeaf && node.expanded) {
        @for (child of node.children; track child.fullPath) {
          <ng-container *ngTemplateOutlet="treeNodeTpl; context: { node: child }"></ng-container>
        }
      }
    </ng-template>

    <!-- Context Menu -->
    @if (contextMenu()) {
      <div class="context-menu" [style.top.px]="contextMenu()!.y" [style.left.px]="contextMenu()!.x"
           (document:click)="contextMenu.set(null)">
        <div class="ctx-item" (click)="onCtxEdit()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
          Edit Key
        </div>
        <div class="ctx-item" (click)="onCtxArchive()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/>
          </svg>
          Archive Key
        </div>
        <div class="ctx-divider"></div>
        <div class="ctx-item danger" (click)="onCtxDelete()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
          </svg>
          Delete Key
        </div>
      </div>
    }
  `,
  styles: [`
    .key-browser {
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
      background: var(--bg-panel);
    }

    .browser-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 12px;
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
    }

    .header-left {
      display: flex;
      align-items: center;
      gap: 4px;

      .key-count {
        font-size: 11px;
        color: var(--text-muted);
        margin-left: 8px;
      }
    }

    .header-right {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .view-btn {
      width: 26px;
      height: 26px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: transparent;
      border: none;
      border-radius: var(--radius-sm);
      color: var(--text-muted);
      cursor: pointer;

      &:hover { background: var(--bg-hover); color: var(--text-primary); }
      &.active { background: var(--bg-surface-2); color: var(--accent-blue); }
    }

    .prefix-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-bottom: 1px solid var(--border);
      background: var(--bg-surface);
      flex-shrink: 0;

      svg { color: var(--text-muted); flex-shrink: 0; }

      .prefix-input {
        flex: 1;
        background: transparent;
        border: none;
        font-size: 11px;
        font-family: var(--font-mono);
        color: var(--text-primary);
        padding: 0;
        outline: none;
        box-shadow: none;

        &::placeholder { color: var(--text-muted); }
      }

      .clear-prefix {
        background: transparent;
        border: none;
        color: var(--text-muted);
        cursor: pointer;
        font-size: 16px;
        line-height: 1;
        padding: 0;

        &:hover { color: var(--text-primary); }
      }
    }

    .browser-content {
      flex: 1;
      overflow-y: auto;
    }

    .loading-state {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 24px 16px;
      font-size: 12px;
      color: var(--text-secondary);
    }

    /* Tree View */
    .tree-view {
      padding: 4px 0;
    }

    .tree-node {
      cursor: pointer;
      user-select: none;

      &:hover .tree-node-inner { background: var(--bg-hover); }
      &.selected .tree-node-inner { background: var(--accent-blue-subtle); }
    }

    .tree-node-inner {
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 4px 8px 4px 4px;
      border-radius: var(--radius-sm);
      margin: 1px 4px;
    }

    .expand-btn {
      width: 16px;
      height: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: transparent;
      border: none;
      color: var(--text-muted);
      cursor: pointer;
      flex-shrink: 0;
      transition: transform var(--transition);
    }

    .leaf-icon {
      width: 16px;
      height: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--text-muted);
      flex-shrink: 0;
    }

    .node-segment {
      font-family: var(--font-mono);
      font-size: 12px;
      color: var(--text-primary);
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;

      &.folder { color: var(--accent-blue); font-weight: 500; }
    }

    .child-count {
      font-size: 10px;
      color: var(--text-muted);
      background: var(--bg-surface-2);
      border-radius: 10px;
      padding: 0 5px;
      min-width: 16px;
      text-align: center;
    }

    .node-version {
      font-size: 10px;
      color: var(--text-muted);
    }

    /* List View */
    .list-view {
      padding: 4px 0;
    }

    .list-item {
      display: flex;
      flex-direction: column;
      gap: 3px;
      padding: 7px 12px;
      cursor: pointer;
      border-bottom: 1px solid var(--border-muted);
      transition: background var(--transition);

      &:hover { background: var(--bg-hover); }
      &.selected { background: var(--accent-blue-subtle); }
    }

    .list-item-key {
      display: flex;
      align-items: center;
      gap: 6px;
      overflow: hidden;

      .key-text {
        font-family: var(--font-mono);
        font-size: 11px;
        color: var(--text-primary);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }

    .list-item-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      padding-left: 17px;

      .key-value-preview {
        font-size: 11px;
        color: var(--text-muted);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        flex: 1;
        font-family: var(--font-mono);
      }
    }
  `]
})
export class KeyBrowserComponent implements OnInit, OnChanges {
  @Input() cluster!: KubernetesCluster;
  @Input() searchQuery = '';
  @Input() selectedKey: EtcdKey | null = null;
  @Output() keySelected = new EventEmitter<EtcdKey>();
  @Output() keyDeleted = new EventEmitter<string>();
  @Output() keyArchived = new EventEmitter<string>();
  @Output() newKey = new EventEmitter<void>();

  private etcdSvc = inject(EtcdService);
  private clusterSvc = inject(ClusterService);

  viewMode = signal<'tree' | 'list'>('tree');
  loading = signal(false);
  allKeys = signal<EtcdKey[]>([]);
  contextMenu = signal<{ x: number; y: number; key: EtcdKey } | null>(null);
  prefixFilter = '';

  displayedKeys = computed(() => {
    let keys = this.allKeys();
    if (this.searchQuery) {
      keys = keys.filter(k => k.key.toLowerCase().includes(this.searchQuery.toLowerCase()));
    }
    if (this.prefixFilter) {
      keys = keys.filter(k => k.key.startsWith(this.prefixFilter));
    }
    return keys;
  });

  treeNodes = computed(() => this.buildTree(this.displayedKeys()));

  ngOnInit(): void { this.loadKeys(); }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['cluster'] && !changes['cluster'].firstChange) this.loadKeys();
  }

  loadKeys(): void {
    this.loading.set(true);
    this.etcdSvc.listKeys().subscribe({
      next: (keys) => { this.allKeys.set(keys); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }

  onPrefixChange(): void { /* reactive via computed */ }

  buildTree(keys: EtcdKey[]): TreeNode[] {
    const root: TreeNode[] = [];
    const nodeMap = new Map<string, TreeNode>();

    for (const key of keys) {
      const segments = key.key.split('/').filter(Boolean);
      let current = root;
      let pathSoFar = '';

      segments.forEach((seg, i) => {
        pathSoFar += '/' + seg;
        const isLast = i === segments.length - 1;
        let node = current.find(n => n.fullPath === pathSoFar);

        if (!node) {
          node = {
            segment: seg,
            fullPath: pathSoFar,
            isLeaf: isLast,
            children: [],
            key: isLast ? key : undefined,
            expanded: true,
            depth: i
          };
          current.push(node);
          nodeMap.set(pathSoFar, node);
        }

        if (!isLast) {
          node.isLeaf = false;
          current = node.children;
        }
      });
    }
    return root;
  }

  toggleNode(node: TreeNode): void {
    node.expanded = !node.expanded;
    this.treeNodes(); // trigger recompute
  }

  onTreeNodeClick(node: TreeNode): void {
    if (node.isLeaf && node.key) {
      this.keySelected.emit(node.key);
    }
  }

  countLeaves(node: TreeNode): number {
    if (node.isLeaf) return 1;
    return node.children.reduce((sum, child) => sum + this.countLeaves(child), 0);
  }

  getValuePreview(value: string): string {
    if (!value) return '(empty)';
    const trimmed = value.replace(/\s+/g, ' ').trim();
    return trimmed.length > 60 ? trimmed.slice(0, 60) + '…' : trimmed;
  }

  onContextMenu(e: MouseEvent, key: EtcdKey): void {
    e.preventDefault();
    this.contextMenu.set({ x: e.clientX, y: e.clientY, key });
  }

  onCtxEdit(): void {
    const ctx = this.contextMenu();
    if (ctx) this.keySelected.emit(ctx.key);
    this.contextMenu.set(null);
  }

  onCtxArchive(): void {
    const ctx = this.contextMenu();
    if (!ctx) return;
    this.etcdSvc.archiveKey(ctx.key.key).subscribe(() => {
      this.clusterSvc.showToast('info', `Archived: ${ctx.key.key}`);
      this.keyArchived.emit(ctx.key.key);
      this.loadKeys();
    });
    this.contextMenu.set(null);
  }

  onCtxDelete(): void {
    const ctx = this.contextMenu();
    if (!ctx) return;
    if (!confirm(`Delete key "${ctx.key.key}"?`)) return;
    this.etcdSvc.deleteKey(ctx.key.key).subscribe(() => {
      this.clusterSvc.showToast('success', `Deleted: ${ctx.key.key}`);
      this.keyDeleted.emit(ctx.key.key);
      this.loadKeys();
    });
    this.contextMenu.set(null);
  }
}
