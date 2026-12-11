/** @jest-environment node */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { repoRoot } from '../support/run-tool';

// Issue #551, decision of 2026-12-11: `AI_USAGE.md` holds one entry per theme, and each task row
// goes to `docs/ai-usage-log.md`. An entries table is a table whose header names the column
// «Rows in `docs/ai-usage-log.md`». In an entry, that cell counts the rows that the entry groups,
// such as «15 rows: 2026-12-09, #790; …». In a row of one task, the cell names one task by its
// date and issue, such as «2026-12-10, #568». So a dated row whose last cell does not start with
// a row count is a row of one task.

const rowsColumn = 'Rows in `docs/ai-usage-log.md`';
const rowCount = /^\d+ rows?:/;

// Splits a Markdown table line into its trimmed cells.
function cellsOf(line: string): string[] {
  return line
    .split('|')
    .slice(1, -1)
    .map((cell) => cell.trim());
}

// Gives the dated rows of each entries table of a file, with their line numbers.
function entryRows(file: string): { line: number; cells: string[] }[] {
  const lines = readFileSync(path.join(repoRoot, file), 'utf8').split('\n');
  const rows: { line: number; cells: string[] }[] = [];
  let inEntriesTable = false;
  lines.forEach((text, index) => {
    if (!text.startsWith('|')) {
      inEntriesTable = false;
      return;
    }
    const cells = cellsOf(text);
    if (cells.includes(rowsColumn)) {
      inEntriesTable = true;
      return;
    }
    if (inEntriesTable && /^\d{4}-\d{2}-\d{2}/.test(cells[0] ?? '')) {
      rows.push({ line: index + 1, cells });
    }
  });
  return rows;
}

describe('ai usage entries', () => {
  it('should_list_no_task_row_when_the_entries_tables_of_ai_usage_hold_one_entry_per_theme', () => {
    const rows = entryRows('AI_USAGE.md');
    expect(rows.length).toBeGreaterThan(0);
    expect(
      rows
        .filter(({ cells }) => !rowCount.test(cells.at(-1) ?? ''))
        .map(({ line, cells }) => `AI_USAGE.md:${line} ${cells[0]} ${cells[1]}`),
    ).toEqual([]);
  });
});
