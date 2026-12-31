import type { RouteMeta } from '@analogjs/router';
import {
  Component,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import {
  VoltCard,
  VoltCardHeader,
  VoltCardTitle,
  VoltCardContent,
  VoltButton,
  VoltError,
} from '@voltui/components/quartz';
import {
  CloudflareAccount,
  formatBytes,
  formatRelative,
  type CloudStorage,
} from '@org/core';
import { CloudFilters, injectCloudFilter } from './cloud-filters';
import { CloudGate } from './cloud-gate';
import { ListSkeleton } from './list-skeleton';
import { ResourceOwner } from './resource-owner';
import { TruncatedNotice } from './truncated-notice';

export const routeMeta: RouteMeta = {
  title: 'Storage · DevFlare',
};

/**
 * The data side of the account: D1 databases and KV namespaces.
 *
 * Each product is reported separately because each is a separate token
 * permission — a token without KV access still shows the databases, with the
 * refusal printed against KV rather than swallowing the whole page.
 *
 * R2 moved to its own section in spec 008: a bucket is the one resource here
 * that can be opened rather than only counted.
 */
@Component({
  selector: 'app-cloud-storage-page',
  imports: [
    TruncatedNotice,
    ResourceOwner,
    LucideAngularModule,
    VoltCard,
    VoltCardHeader,
    VoltCardTitle,
    VoltCardContent,
    VoltButton,
    VoltError,
    CloudFilters,
    CloudGate,
    ListSkeleton,
  ],
  template: `
    <div class="space-y-6">
      <div
        class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"
      >
        <div>
          <h1 class="text-3xl font-bold tracking-tight">Storage</h1>
          <p class="text-muted-foreground mt-1">
            Databases and namespaces on your account
          </p>
        </div>
        @if (status()?.configured) {
          <volt-button variant="outline" size="sm" (click)="reload()">
            <lucide-icon
              name="refresh-cw"
              class="w-4 h-4 mr-1"
              [class.animate-spin]="loading()"
            />
            Reload
          </volt-button>
        }
      </div>

      <app-cloud-gate [status]="status()">
        @if (error()) {
          <volt-error class="mb-4">{{ error() }}</volt-error>
        }

        @if (loading() && !storage()) {
          <app-list-skeleton />
        } @else if (storage(); as data) {
          <app-cloud-filters class="mb-6 block" [filter]="filter" />
          <div class="space-y-6">
            <volt-card>
              <volt-card-header
                class="flex flex-row items-center justify-between"
              >
                <volt-card-title class="flex items-center gap-2">
                  <lucide-icon
                    name="database"
                    class="w-5 h-5 text-emerald-500"
                  />
                  D1
                </volt-card-title>
                <span class="text-sm text-muted-foreground"
                  >{{ data.d1.items.length }} databases</span
                >
              </volt-card-header>
              <volt-card-content>
                <app-truncated-notice
                  [truncated]="data.d1.truncated"
                  what="databases"
                />
                @if (data.d1.error) {
                  <volt-error>{{ data.d1.error }}</volt-error>
                } @else if (databases().length === 0) {
                  <p class="text-muted-foreground py-6 text-center">
                    {{
                      data.d1.items.length
                        ? 'No database matches.'
                        : 'No databases yet.'
                    }}
                  </p>
                } @else {
                  <ul class="divide-y divide-border">
                    @for (database of databases(); track database.id) {
                      <li class="py-3 flex items-center justify-between gap-3">
                        <div class="min-w-0">
                          <p class="font-medium truncate">
                            {{ database.name }}
                          </p>
                          <p class="text-xs text-muted-foreground font-mono">
                            {{ database.id }}
                          </p>
                          <app-resource-owner
                            class="mt-1 block"
                            [type]="'d1'"
                            [resourceId]="database.id"
                            [label]="database.name"
                            [compact]="true"
                          />
                        </div>
                        <div
                          class="text-sm text-muted-foreground whitespace-nowrap text-right"
                        >
                          <div>{{ bytes(database.sizeBytes) }}</div>
                          @if (database.tables !== null) {
                            <div class="text-xs">
                              {{ database.tables }} tables
                            </div>
                          }
                        </div>
                      </li>
                    }
                  </ul>
                }
              </volt-card-content>
            </volt-card>

            <volt-card>
              <volt-card-header
                class="flex flex-row items-center justify-between"
              >
                <volt-card-title class="flex items-center gap-2">
                  <lucide-icon name="boxes" class="w-5 h-5 text-violet-500" />
                  KV
                </volt-card-title>
                <span class="text-sm text-muted-foreground"
                  >{{ data.kv.items.length }} namespaces</span
                >
              </volt-card-header>
              <volt-card-content>
                <app-truncated-notice
                  [truncated]="data.kv.truncated"
                  what="namespaces"
                />
                @if (data.kv.error) {
                  <volt-error>{{ data.kv.error }}</volt-error>
                } @else if (namespaces().length === 0) {
                  <p class="text-muted-foreground py-6 text-center">
                    {{
                      data.kv.items.length
                        ? 'No namespace matches.'
                        : 'No namespaces yet.'
                    }}
                  </p>
                } @else {
                  <ul class="divide-y divide-border">
                    @for (namespace of namespaces(); track namespace.id) {
                      <li class="py-3">
                        <p class="font-medium truncate">{{ namespace.name }}</p>
                        <p class="text-xs text-muted-foreground font-mono">
                          {{ namespace.id }}
                        </p>
                        <app-resource-owner
                          class="mt-1 block"
                          [type]="'kv'"
                          [resourceId]="namespace.id"
                          [label]="namespace.name"
                          [compact]="true"
                        />
                      </li>
                    }
                  </ul>
                }
              </volt-card-content>
            </volt-card>
          </div>
        }
      </app-cloud-gate>
    </div>
  `,
})
export default class CloudStoragePage {
  #cloud = inject(CloudflareAccount);

  status = this.#cloud.status;
  storage = signal<CloudStorage | null>(null);
  loading = signal(true);
  error = signal('');

  protected readonly relative = formatRelative;
  protected readonly bytes = formatBytes;

  protected readonly filter = injectCloudFilter();
  protected readonly databases = computed(() =>
    this.filter.apply(this.storage()?.d1.items ?? [], (database) => ({
      type: 'd1',
      id: database.id,
      name: database.name,
      date: database.createdAt,
    })),
  );
  protected readonly namespaces = computed(() =>
    this.filter.apply(this.storage()?.kv.items ?? [], (namespace) => ({
      type: 'kv',
      id: namespace.id,
      name: namespace.name,
    })),
  );

  constructor() {
    // Browser-only: the service fetches a relative URL, which throws
    // `ERR_INVALID_URL` under SSR.
    afterNextRender(() => this.load());
  }

  async reload() {
    await this.load(true);
  }

  private async load(refresh = false) {
    this.loading.set(true);
    this.error.set('');
    try {
      const status = await this.#cloud.loadStatus();
      if (status.admin && status.configured) {
        this.storage.set(await this.#cloud.loadStorage(refresh));
      }
    } catch (error: unknown) {
      this.error.set(
        error instanceof Error ? error.message : 'Failed to load storage',
      );
    } finally {
      this.loading.set(false);
    }
  }
}
