import { Injectable } from '@angular/core';
import * as Papa from 'papaparse';

export interface CsvParseResult<T = unknown> {
  data: T[];
  errors: Papa.ParseError[];
}

type Cell = string | number | boolean | null;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A list becomes JSON in its cell: a CSV has no other way to hold it. */
const cell = (value: unknown): Cell =>
  typeof value === 'object' && value !== null
    ? JSON.stringify(value)
    : ((value ?? null) as Cell);

/** `{ a: 1, b: { c: 2 } }` → `{ a: 1, 'b.c': 2 }`. */
function flatten(row: Record<string, unknown>, prefix = ''): [string, Cell][] {
  return Object.entries(row).flatMap(([key, value]): [string, Cell][] =>
    isObject(value) && Object.keys(value).length
      ? flatten(value, `${prefix}${key}.`)
      : [[prefix + key, cell(value)]],
  );
}

/** The rows of a CSV, or null when the JSON is not tabular. */
function toRows(json: unknown): Record<string, Cell>[] | Cell[][] | null {
  const list = Array.isArray(json) ? json : [json];
  if (list.every(isObject)) {
    return list.map((row) => Object.fromEntries(flatten(row)));
  }
  if (list.every((row): row is unknown[] => Array.isArray(row))) {
    return list.map((row) => row.map(cell));
  }
  return null;
}

/**
 * Only plain numbers. "00700", "+34600" and ids too long for a number to hold
 * exactly are codes, and converting them would change them.
 */
const PLAIN_NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?$/;

function typedValue(value: string): Cell {
  if (value === '') return null;
  if (/^(true|false)$/i.test(value)) return value.toLowerCase() === 'true';
  const exact = Math.abs(Number(value)) <= Number.MAX_SAFE_INTEGER;
  return PLAIN_NUMBER.test(value) && exact ? Number(value) : value;
}

@Injectable({
  providedIn: 'root',
})
export class DataConverter {
  jsonToCsv(json: string): { csv: string; error?: string } {
    try {
      const rows = toRows(JSON.parse(json));
      if (!rows) {
        return {
          csv: '',
          error: 'Only an object, or a list of objects or rows, fits in a CSV.',
        };
      }
      const csv = Papa.unparse(rows as unknown[], {
        quotes: false,
        quoteChar: '"',
        escapeChar: '"',
        delimiter: ',',
        header: true,
        newline: '\n',
        // Every key of every row: by default only the first row's are written.
        columns: Array.isArray(rows[0])
          ? undefined
          : [...new Set(rows.flatMap((row) => Object.keys(row)))],
      });
      return { csv };
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Unknown error';
      return { csv: '', error: 'Invalid JSON: ' + message };
    }
  }

  csvToJson(csv: string): { json: string; error?: string } {
    const result = Papa.parse(csv, {
      header: true,
      skipEmptyLines: true,
      transform: typedValue,
    });

    // With a single column there is no delimiter to find, which is not an error.
    const error = result.errors.find(
      ({ code }) => code !== 'UndetectableDelimiter',
    );
    if (error) {
      return { json: '', error: 'CSV Error: ' + error.message };
    }

    return { json: JSON.stringify(result.data, null, 2) };
  }

  prettifyJson(json: string): { pretty: string; error?: string } {
    try {
      const parsed = JSON.parse(json);
      return { pretty: JSON.stringify(parsed, null, 2) };
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Unknown error';
      return { pretty: '', error: 'Invalid JSON: ' + message };
    }
  }
}
