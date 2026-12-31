import type { RouteMeta } from '@analogjs/router';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DataConverter } from '../tools/data-converter.service';
import {
  VoltButton,
  VoltCard,
  VoltCardContent,
  VoltCardHeader,
  VoltCardTitle,
  VoltTextarea,
} from '@voltui/components/quartz';
import { LucideAngularModule } from 'lucide-angular';

export const routeMeta: RouteMeta = {
  title: 'Data Converter · DevTools',
};

@Component({
  selector: 'app-data-converter-page',
  imports: [
    FormsModule,
    LucideAngularModule,
    VoltCard,
    VoltCardHeader,
    VoltCardTitle,
    VoltCardContent,
    VoltTextarea,
    VoltButton,
  ],
  template: `
    <div class="space-y-6">
      <div>
        <h1 class="text-3xl font-bold tracking-tight">Data Converter</h1>
        <p class="text-muted-foreground mt-1">
          Convert between JSON and CSV formats instantly
        </p>
      </div>

      <div
        class="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-4 items-start"
      >
        <!-- JSON Panel -->
        <volt-card>
          <volt-card-header class="flex flex-row items-center justify-between">
            <volt-card-title>JSON</volt-card-title>
            <div class="flex gap-2">
              <volt-button size="sm" variant="ghost" (click)="prettifyJson()"
                >Prettify</volt-button
              >
              <volt-button size="sm" variant="ghost" (click)="clearJson()"
                >Clear</volt-button
              >
            </div>
          </volt-card-header>
          <volt-card-content>
            <label for="jsonInput" class="sr-only">JSON</label>
            <volt-textarea
              [id]="'jsonInput'"
              [(value)]="jsonInput"
              (valueChange)="onJsonChange($event)"
              placeholder='[{"name": "John", "age": 30}]'
              class="font-mono text-xs"
              [rows]="14"
              resize="vertical"
              [state]="jsonError() ? 'error' : 'default'"
            />
            @if (jsonError()) {
              <p
                class="text-xs text-red-700 dark:text-red-400 font-medium mt-2"
              >
                {{ jsonError() }}
              </p>
            }
          </volt-card-content>
        </volt-card>

        <!-- Controls -->
        <div
          class="flex lg:flex-col items-center justify-center gap-4 py-2 lg:self-center"
        >
          <volt-button
            variant="solid"
            (click)="convertJsonToCsv()"
            title="JSON → CSV"
          >
            <lucide-icon
              name="arrow-right-left"
              class="w-4 h-4 lg:rotate-0 rotate-90"
            />
            <span class="sr-only lg:not-sr-only lg:ml-2">JSON → CSV</span>
          </volt-button>
          <volt-button
            variant="outline"
            (click)="convertCsvToJson()"
            title="CSV → JSON"
          >
            <lucide-icon
              name="arrow-right-left"
              class="w-4 h-4 lg:rotate-0 rotate-90"
            />
            <span class="sr-only lg:not-sr-only lg:ml-2">CSV → JSON</span>
          </volt-button>
        </div>

        <!-- CSV Panel -->
        <volt-card>
          <volt-card-header class="flex flex-row items-center justify-between">
            <volt-card-title>CSV</volt-card-title>
            <volt-button size="sm" variant="ghost" (click)="clearCsv()"
              >Clear</volt-button
            >
          </volt-card-header>
          <volt-card-content>
            <label for="csvInput" class="sr-only">CSV</label>
            <volt-textarea
              [id]="'csvInput'"
              [(value)]="csvInput"
              placeholder="name,age&#10;John,30"
              class="font-mono text-xs"
              [rows]="14"
              resize="vertical"
              [state]="csvError() ? 'error' : 'default'"
            />
            @if (csvError()) {
              <p
                class="text-xs text-red-700 dark:text-red-400 font-medium mt-2"
              >
                {{ csvError() }}
              </p>
            }
          </volt-card-content>
        </volt-card>
      </div>
    </div>
  `,
})
export default class DataConverterPage {
  jsonInput = signal('');
  csvInput = signal('');
  jsonError = signal<string | null>(null);
  csvError = signal<string | null>(null);

  #dataConverterService = inject(DataConverter);

  onJsonChange(value: string) {
    this.jsonInput.set(value);
    if (this.jsonError()) this.jsonError.set(null);
  }

  prettifyJson() {
    const raw = this.jsonInput();
    if (!raw.trim()) return;
    const result = this.#dataConverterService.prettifyJson(raw);
    if (result.error) {
      this.jsonError.set(result.error);
    } else {
      this.jsonInput.set(result.pretty);
      this.jsonError.set(null);
    }
  }

  clearJson() {
    this.jsonInput.set('');
    this.jsonError.set(null);
  }

  clearCsv() {
    this.csvInput.set('');
    this.csvError.set(null);
  }

  convertJsonToCsv() {
    this.jsonError.set(null);
    const raw = this.jsonInput();
    if (!raw.trim()) return;

    const result = this.#dataConverterService.jsonToCsv(raw);
    if (result.error) {
      this.jsonError.set(result.error);
    } else {
      this.csvInput.set(result.csv);
    }
  }

  convertCsvToJson() {
    this.csvError.set(null);
    const raw = this.csvInput();
    if (!raw.trim()) return;

    const result = this.#dataConverterService.csvToJson(raw);
    if (result.error) {
      this.csvError.set(result.error);
    } else {
      this.jsonInput.set(result.json);
    }
  }
}
