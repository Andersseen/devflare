import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  VoltCard,
  VoltCardContent,
  VoltSkeleton,
} from '@voltui/components/quartz';

/** The shape of a Cloud list while it loads. */
@Component({
  selector: 'app-list-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [VoltCard, VoltCardContent, VoltSkeleton],
  template: `
    <div class="space-y-6" role="status" [attr.aria-label]="label()">
      <volt-card>
        <volt-card-content class="pt-6">
          <div class="divide-y divide-border">
            @for (row of [1, 2, 3, 4, 5]; track row) {
              <div class="flex items-center justify-between gap-4 py-3">
                <div class="space-y-2">
                  <volt-skeleton class="h-5 w-40" />
                  <volt-skeleton class="h-4 w-56" />
                </div>
                <volt-skeleton class="h-4 w-24" />
              </div>
            }
          </div>
        </volt-card-content>
      </volt-card>
    </div>
  `,
})
export class ListSkeleton {
  readonly label = input('Reading your Cloudflare account');
}
