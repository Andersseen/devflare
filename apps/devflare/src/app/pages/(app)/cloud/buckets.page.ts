import type { RouteMeta } from '@analogjs/router';
import {
  Component,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import {
  VoltCard,
  VoltCardContent,
  VoltButton,
  VoltError,
} from '@voltui/components/quartz';
import { CloudflareAccount, formatRelative, type CloudBucket } from '@org/core';
import { CloudFilters, injectCloudFilter } from './cloud-filters';
import { CloudGate } from './cloud-gate';
import { ListSkeleton } from './list-skeleton';
import { ResourceOwner } from './resource-owner';
import { TruncatedNotice } from './truncated-notice';

export const routeMeta: RouteMeta = {
  title: 'Buckets · DevFlare',
};

/**
 * The R2 buckets on the account, each one a way in.
 *
 * Split out of Storage (spec 008): D1 and KV are inventories you read from the
 * outside, while a bucket has contents worth opening, and burying the one
 * navigable resource in a flat list is what made the section feel finished when
 * it was not.
 */
@Component({
  selector: 'app-cloud-buckets-page',
  imports: [
    TruncatedNotice,
    ResourceOwner,
    RouterLink,
    LucideAngularModule,
    VoltCard,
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
          <h1 class="text-3xl font-bold tracking-tight">Buckets</h1>
          <p class="text-muted-foreground mt-1">
            R2 object storage on your account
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

        @if (loading() && !buckets().length) {
          <app-list-skeleton />
        } @else {
          <app-cloud-filters class="mb-6 block" [filter]="filter" />
          <volt-card>
            <volt-card-content class="pt-6">
              <app-truncated-notice [truncated]="truncated()" what="buckets" />
              @if (shown().length === 0) {
                <p class="text-muted-foreground py-6 text-center">
                  {{
                    buckets().length
                      ? 'No bucket matches.'
                      : 'No buckets on this account yet.'
                  }}
                </p>
              } @else {
                <ul class="divide-y divide-border">
                  @for (bucket of shown(); track bucket.name) {
                    <li>
                      <a
                        [routerLink]="['/cloud/buckets', bucket.name]"
                        class="flex items-center justify-between gap-3 py-3 group"
                      >
                        <span class="flex items-center gap-3 min-w-0">
                          <lucide-icon
                            name="hard-drive"
                            class="w-4 h-4 text-orange-500 shrink-0"
                          />
                          <span
                            class="font-medium truncate group-hover:text-primary group-hover:underline"
                            >{{ bucket.name }}</span
                          >
                        </span>
                        <span
                          class="text-sm text-muted-foreground whitespace-nowrap"
                        >
                          @if (bucket.location) {
                            {{ bucket.location }} ·
                          }
                          created {{ relative(bucket.createdAt) }}
                        </span>
                      </a>
                      <app-resource-owner
                        class="-mt-1 block pb-3 pl-7"
                        [type]="'r2'"
                        [resourceId]="bucket.name"
                        [compact]="true"
                      />
                    </li>
                  }
                </ul>
              }
            </volt-card-content>
          </volt-card>
        }
      </app-cloud-gate>
    </div>
  `,
})
export default class CloudBucketsPage {
  #cloud = inject(CloudflareAccount);

  status = this.#cloud.status;
  buckets = signal<CloudBucket[]>([]);
  truncated = signal(false);
  loading = signal(true);
  error = signal('');

  protected readonly relative = formatRelative;

  protected readonly filter = injectCloudFilter();
  protected readonly shown = computed(() =>
    this.filter.apply(this.buckets(), (bucket) => ({
      type: 'r2',
      id: bucket.name,
      name: bucket.name,
      date: bucket.createdAt,
    })),
  );

  constructor() {
    // Browser-only: the service fetches a relative URL, which throws under SSR.
    afterNextRender(() => void this.load());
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
        const { items, truncated } = await this.#cloud.loadBuckets(refresh);
        this.buckets.set(items);
        this.truncated.set(truncated ?? false);
      }
    } catch (error: unknown) {
      this.error.set(
        error instanceof Error ? error.message : 'Could not read the buckets',
      );
    } finally {
      this.loading.set(false);
    }
  }
}
