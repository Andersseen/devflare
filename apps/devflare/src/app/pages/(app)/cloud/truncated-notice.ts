import { Component, input } from '@angular/core';

/**
 * Said wherever a listing stopped at the server's safety cap, so a partial list
 * is never mistaken for the whole account.
 */
@Component({
  selector: 'app-truncated-notice',
  template: `
    @if (truncated()) {
      <p
        role="status"
        data-testid="truncated-notice"
        class="mb-3 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
      >
        This list is incomplete: your account has more {{ what() }} than
        DevFlare reads at once.
      </p>
    }
  `,
})
export class TruncatedNotice {
  readonly truncated = input<boolean | undefined>(false);
  /** Plural noun, as in "more Pages projects". */
  readonly what = input.required<string>();
}
