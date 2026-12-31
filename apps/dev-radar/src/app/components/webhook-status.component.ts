import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { timeAgo } from '../radar/format';

/**
 * Whether webhooks work, as opposed to whether a secret is set here.
 *
 * Only DevRadar's half of the setup is visible from this side: the secret can
 * be stored while GitHub signs with another one (or sends nothing at all). The
 * proof is an accepted delivery, so nothing is green before the first.
 */
@Component({
  selector: 'app-webhook-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideAngularModule],
  template: `
    @if (configured() && lastEventAt(); as last) {
      @if (!problemsOnly()) {
        <p
          class="flex items-center gap-2 text-sm"
          data-testid="webhook-status"
          data-webhook="receiving"
        >
          <lucide-icon
            name="circle-check"
            class="h-4 w-4 shrink-0 text-emerald-600"
          />
          Webhooks working: last event received {{ ago(last) }}.
        </p>
      }
    } @else {
      <div
        class="flex gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
        role="status"
        data-testid="webhook-status"
        [attr.data-webhook]="configured() ? 'never-received' : 'off'"
      >
        <lucide-icon
          name="triangle-alert"
          class="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
        />
        @if (configured()) {
          <p>
            No webhook has ever arrived from GitHub. The secret is set here;
            check that the GitHub App uses the same one, and look at its Recent
            deliveries. Until then, changes are only noticed by the scheduled
            sync.
          </p>
        } @else {
          <p>
            Webhooks are off until
            <code class="rounded bg-muted px-1 py-0.5 text-xs"
              >GITHUB_WEBHOOK_SECRET</code
            >
            is set; changes are only noticed by manual or scheduled syncs.
          </p>
        }
      </div>
    }
  `,
})
export class WebhookStatusComponent {
  readonly configured = input.required<boolean>();
  readonly lastEventAt = input.required<string | null>();
  /** Say nothing when all is well (pages that are not about the setup). */
  readonly problemsOnly = input(false);

  protected readonly ago = (iso: string) => timeAgo(iso);
}
