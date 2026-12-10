/** @jest-environment node */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';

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

// A line of a document may write the words only when it records the removal of the mark.
// Each entry names the file, a fragment of the line and the reason to keep it.
type KeptLine = { file: string; fragment: string; reason: string };

const keptLines: KeptLine[] = [
  {
    file: 'docs/REQUIREMENTS.md',
    fragment: '- **C8:** The app uses no tactical word of Domain-Driven Design',
    reason: 'C8 records the question, the report of the professor and the removal of the mark.',
  },
  {
    file: 'docs/REQUIREMENTS.md',
    fragment: 'no box carries the mark «value object» (decision of the team of 2026-12-08)',
    reason: 'The answer of C8 records the removal of the mark.',
  },
  {
    file: 'docs/REQUIREMENTS.md',
    fragment: 'This does not depend on the mark «value object»',
    reason: 'The answer of C8 records that the removal of the mark changes no gate.',
  },
  {
    file: 'docs/architecture/classes.md',
    fragment: 'Since 2026-12-08 no box of the views carries `«value object»` (decision 73).',
    reason: 'The paragraph of the kinds of box records the removal of the mark.',
  },
  {
    file: 'docs/architecture/classes.md',
    fragment: 'On 2026-12-08 the team removed `«value object»` too',
    reason: 'The paragraph of the stereotypes records the removal of the mark.',
  },
  {
    file: 'docs/architecture/classes.md',
    fragment: 'No new mark replaces `«value object»`',
    reason: 'The paragraph of the stereotypes records that no mark replaces it.',
  },
  {
    file: 'docs/architecture/classes.md',
    fragment: 'of the diagrams that the tool draws from them carries `«value object»`',
    reason: 'The paragraph of the stereotypes records the new drawing of the views.',
  },
  {
    file: 'docs/architecture/classes.md',
    fragment: 'and «value object» stays (option C of #497)',
    reason: 'The history of decision 52 records the mark before its removal.',
  },
  {
    file: 'docs/architecture/classes.md',
    fragment: 'Since 2026-12-08 «value object» stays no more',
    reason: 'The history of decision 52 records the removal of the mark.',
  },
  {
    file: 'docs/architecture/classes.md',
    fragment: '73. **The mark «value object» leaves the documents',
    reason: 'The title of decision 73 names the removed mark.',
  },
  {
    file: 'docs/architecture/classes.md',
    fragment: 'on hearing that the app has value objects, asked what the app needs them for',
    reason: 'Decision 73 records the question of the professor as a member of the team reports it.',
  },
  {
    file: 'docs/architecture/classes.md',
    fragment: 'also covers the mark «value object»: no box and no document of the app carries it',
    reason: 'Decision 73 records the removal of the mark.',
  },
  {
    file: 'docs/architecture/classes.md',
    fragment: 'describe each class without the words «value object»',
    reason: 'Decision 73 records the new wording of the decisions above it.',
  },
  {
    file: 'docs/architecture/classes.md',
    fragment: 'no box and no legend of a view carries `«value object»`',
    reason: 'Decision 73 records the new drawing of the views.',
  },
  {
    file: 'docs/architecture/classes.md',
    fragment: 'A box that carried only `«value object»` now has no stereotype line',
    reason: 'Decision 73 records how a box without the mark looks.',
  },
  {
    file: 'docs/architecture/classes.md',
    fragment: 'the notes of the views no longer call a class a value object',
    reason: 'Decision 73 records the new notes of the views.',
  },
];

// The Markdown files of docs/, src/ and app/, README.md and AGENTS.md are the documents of the app.
// `docs/ai-usage-log.md` is out. It is a dated record, as `AI_USAGE.md` and `CHANGELOG.md` are,
// and each row keeps the words of its day (#551).
const datedRecords = ['docs/ai-usage-log.md'];

function documents(): string[] {
  return [
    ...['docs', 'src', 'app']
      .flatMap(textFiles)
      .filter((file) => file.endsWith('.md') && !datedRecords.includes(file)),
    'README.md',
    'AGENTS.md',
  ];
}

// Returns every line of a document that writes the words, in any letter case.
function linesWithTheWords(): { file: string; line: number; text: string }[] {
  return documents().flatMap((file) =>
    readFileSync(path.join(repoRoot, file), 'utf8')
      .split('\n')
      .map((text, index) => ({ file, line: index + 1, text }))
      .filter(({ text }) => /value object/i.test(text)),
  );
}

// Returns every comment of a source file with the position of its first character.
// The TypeScript parser reads the code, so a string or a JSX text is no comment.
function comments(file: ts.SourceFile): { pos: number; text: string }[] {
  const found = new Map<number, string>();
  const visit = (node: ts.Node): void => {
    const ranges = [
      ...(ts.getLeadingCommentRanges(file.text, node.pos) ?? []),
      ...(ts.getTrailingCommentRanges(file.text, node.end) ?? []),
    ];
    ranges.forEach((range) => found.set(range.pos, file.text.slice(range.pos, range.end)));
    node.getChildren(file).forEach(visit);
  };
  visit(file);
  return [...found].map(([pos, text]) => ({ pos, text }));
}

// Returns every comment line of a `.ts` or `.tsx` file of src/ and app/ that writes the words,
// in any letter case, as `<file>:<line>` (decision 73 of docs/architecture/classes.md).
function commentLinesWithTheWords(): string[] {
  return ['src', 'app']
    .flatMap(textFiles)
    .filter((file) => /\.tsx?$/.test(file))
    .flatMap((relative) => {
      const kind = relative.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
      const source = readFileSync(path.join(repoRoot, relative), 'utf8');
      const file = ts.createSourceFile(relative, source, ts.ScriptTarget.Latest, true, kind);
      return comments(file).flatMap(({ pos, text }) => {
        const first = file.getLineAndCharacterOfPosition(pos).line;
        return text
          .split('\n')
          .map((line, index) => ({ line: first + index + 1, text: line }))
          .filter((line) => /value object/i.test(line.text))
          .map((line) => `${relative}:${line.line}`);
      });
    });
}

function isKept(file: string, text: string): boolean {
  return keptLines.some((kept) => kept.file === file && text.includes(kept.fragment));
}

describe('class diagram marks', () => {
  it('should_list_no_file_when_no_view_or_generated_diagram_writes_value_object', () => {
    expect(filesWithTheMark()).toEqual([]);
  });

  it('should_list_no_line_when_every_document_line_with_value_object_is_kept', () => {
    const outside = linesWithTheWords()
      .filter(({ file, text }) => !isKept(file, text))
      .map(({ file, line }) => `${file}:${line}`);
    expect(outside).toEqual([]);
  });

  it('should_list_no_line_when_no_comment_of_src_or_app_writes_value_object', () => {
    expect(commentLinesWithTheWords()).toEqual([]);
  });

  it('should_list_no_kept_line_when_each_one_still_matches_a_document_line', () => {
    const found = linesWithTheWords();
    const stale = keptLines
      .filter(
        (kept) =>
          !found.some(({ file, text }) => file === kept.file && text.includes(kept.fragment)),
      )
      .map((kept) => `${kept.file}: ${kept.fragment}`);
    expect(stale).toEqual([]);
  });
});
