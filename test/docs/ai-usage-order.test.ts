/** @jest-environment node */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { repoRoot } from '../support/run-tool';

// Issue #551, decision of 2026-12-09: the AI usage log reads newest first, as `CHANGELOG.md` does.
// The test reads each Markdown table of a file. A row is dated when its first cell holds a date.
// The newest date of that cell is the date of the row. A cell such as «2026-11-04 to 2026-11-05»
// gives 2026-11-05. Each table is checked on its own, so a line outside a table starts again.

type DatedRow = { line: number; date: string };

// Gives the dated rows of each table of a file, one list per table.
function datedTables(file: string): DatedRow[][] {
  const lines = readFileSync(path.join(repoRoot, file), 'utf8').split('\n');
  const tables: DatedRow[][] = [];
  let current: DatedRow[] | undefined;
  lines.forEach((text, index) => {
    if (!text.startsWith('|')) {
      current = undefined;
      return;
    }
    if (!current) {
      current = [];
      tables.push(current);
    }
    const dates = text.split('|')[1]?.match(/\d{4}-\d{2}-\d{2}/g);
    if (dates) {
      current.push({ line: index + 1, date: [...dates].sort().at(-1) ?? '' });
    }
  });
  return tables.filter((rows) => rows.length > 0);
}

// Lists each row whose date is later than the date of the dated row above it.
function rowsOutOfOrder(file: string): string[] {
  return datedTables(file).flatMap((rows) =>
    rows.flatMap((row, index) => {
      const above = rows[index - 1];
      return above && row.date > above.date
        ? [`${file}:${row.line} ${row.date} is later than ${above.date} of line ${above.line}`]
        : [];
    }),
  );
}

describe('ai usage log order', () => {
  it('should_list_no_row_out_of_order_when_the_log_rows_are_newest_first', () => {
    expect(datedTables('docs/ai-usage-log.md').flat().length).toBeGreaterThan(0);
    expect(rowsOutOfOrder('docs/ai-usage-log.md')).toEqual([]);
  });

  it('should_list_no_entry_out_of_order_when_the_entries_of_ai_usage_are_newest_first', () => {
    expect(datedTables('AI_USAGE.md').flat().length).toBeGreaterThan(0);
    expect(rowsOutOfOrder('AI_USAGE.md')).toEqual([]);
  });
});
