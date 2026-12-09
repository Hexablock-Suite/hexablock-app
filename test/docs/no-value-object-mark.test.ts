/** @jest-environment node */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { repoRoot } from '../support/run-tool';

// Decision 73 of docs/architecture/classes.md removes the mark «value object» from the app.
// The views are the source of the mark, and the other files are generated from them.
const markedSources = [
  'docs/architecture/classes/views',
  'docs/architecture/classes/text',
  'docs/architecture/classes/d2',
  'docs/architecture/layers/views',
  'docs/architecture/classes.drawio',
];

// Returns every text file under the path, or the path itself when it is a file.
function textFiles(relative: string): string[] {
  const absolute = path.join(repoRoot, relative);
  if (statSync(absolute).isFile()) return [relative];
  return readdirSync(absolute, { withFileTypes: true }).flatMap((entry) => {
    const child = path.join(relative, entry.name);
    if (entry.isDirectory()) return textFiles(child);
    return entry.name.endsWith('.png') ? [] : [child];
  });
}

// Returns the files that still write the mark, in any letter case.
function filesWithTheMark(): string[] {
  return markedSources
    .flatMap(textFiles)
    .filter((file) => /value object/i.test(readFileSync(path.join(repoRoot, file), 'utf8')));
}

describe('class diagram marks', () => {
  it('should_list_no_file_when_no_view_or_generated_diagram_writes_value_object', () => {
    expect(filesWithTheMark()).toEqual([]);
  });
});
