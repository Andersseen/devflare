import { Component, Injectable, inject, signal } from '@angular/core';
import {
  VoltDialogContent,
  VoltDialogDescription,
  VoltDialogOverlay,
  VoltDialogRef,
  VoltDialogService,
  VoltDialogTitle,
  VoltInput,
  VoltNativeButton,
} from '@voltui/components/quartz';

import { MoveEnterDirective } from 'angular-movement';
import { OPENING, OPENING_MS } from './motion';

export interface Question {
  title: string;
  /** What happens if they say yes. */
  body: string;
  /** The verb on the button: "Delete", "Redeploy". */
  action: string;
  /** It cannot be undone. */
  destructive?: boolean;
}

interface Asked extends Question {
  /** Label of an optional line of text to send along. */
  note?: string;
}

/** Yes is the text (empty without one); closing it any other way is no. */
@Component({
  selector: 'org-confirm-dialog',
  imports: [
    MoveEnterDirective,
    VoltDialogContent,
    VoltDialogDescription,
    VoltDialogOverlay,
    VoltDialogTitle,
    VoltInput,
    VoltNativeButton,
  ],
  template: `
    <div voltDialogOverlay></div>
    <div
      voltDialogContent
      [moveEnter]="opening"
      [moveDuration]="openingMs"
      role="alertdialog"
      class="w-[calc(100%-2rem)] max-w-md"
    >
      <h2 voltDialogTitle>{{ question.title }}</h2>
      <p voltDialogDescription class="mt-2 break-words">{{ question.body }}</p>
      @if (question.note; as note) {
        <volt-input
          class="mt-4"
          [(value)]="text"
          [placeholder]="note"
          [ariaLabel]="note"
        />
      }
      <div class="mt-6 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          voltButton
          variant="outline"
          data-cancel
          (click)="ref.close()"
        >
          Cancel
        </button>
        <button
          type="button"
          voltButton
          [variant]="question.destructive ? 'destructive' : 'solid'"
          (click)="ref.close(text())"
        >
          {{ question.action }}
        </button>
      </div>
    </div>
  `,
})
export class ConfirmDialog {
  protected readonly ref = inject<VoltDialogRef<string>>(VoltDialogRef);
  protected readonly question = this.ref.data as Asked;
  protected readonly text = signal('');
  protected readonly opening = OPENING;
  protected readonly openingMs = OPENING_MS;
}

/** Asks before something that changes production or cannot be undone. */
@Injectable({ providedIn: 'root' })
export class Confirm {
  readonly #dialogs = inject(VoltDialogService);

  async ask(question: Question): Promise<boolean> {
    return (await this.#open(question)) !== undefined;
  }

  /** The text they wrote, possibly empty; null when they said no. */
  async askWithNote(question: Question, note: string): Promise<string | null> {
    return (await this.#open({ ...question, note })) ?? null;
  }

  #open(data: Asked): Promise<string | undefined> {
    return this.#dialogs.open<string>(ConfirmDialog, {
      data,
      role: 'alertdialog',
      // Enter must not do it by accident.
      initialFocus: '[data-cancel]',
    }).closed;
  }
}
