/** @jest-environment node */
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { repoRoot } from '../support/run-tool';

// APP-NFR-09 (statement §3.3, issue #534): each row of the pattern table of the README section
// «Design Patterns» has one code fragment. The fragments live under «### Code fragments», one
// «#### <pattern>» subsection per row. A subsection links one file of `src/` and then shows
// one fenced block. The block is a run of whole lines of that file, byte for byte.
// The test does not judge whether a fragment shows its pattern: a reviewer checks that.

const readme = readFileSync(path.join(repoRoot, 'README.md'), 'utf8');

type Fragment = { pattern: string; file: string | undefined; code: string };
// Gives the text of a file, or undefined when the path names no file.
type ReadSource = (file: string) => string | undefined;

const readSource: ReadSource = (file) => {
  const target = path.join(repoRoot, file);
  return existsSync(target) && statSync(target).isFile() ? readFileSync(target, 'utf8') : undefined;
};

// The text between `## Design Patterns` and the next level-2 heading.
function patternSection(text: string): string {
  return text.split('\n## Design Patterns\n')[1]?.split('\n## ')[0] ?? '';
}

// The first cell of each row of the pattern table. The table stands before the first
// level-3 heading. Its first two lines are the header and the separator.
function tableRows(section: string): string[] {
  const intro = section.split('\n### ')[0] ?? '';
  return intro
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .slice(2)
    .map((line) => line.split('|')[1]?.trim() ?? '');
}

// Each fenced block of the part «Code fragments». Its pattern is the heading of its
// subsection, and its file is the `src/` link between that heading and the block.
function fragmentsIn(section: string): Fragment[] {
  const part = section.split('\n### Code fragments\n')[1]?.split('\n### ')[0] ?? '';
  return `\n${part}`
    .split('\n#### ')
    .slice(1)
    .flatMap((subsection) => {
      const pattern = subsection.split('\n')[0] ?? '';
      return [...subsection.matchAll(/^```[a-z]*\n([\s\S]*?)^```$/gm)].map((block) => {
        const before = subsection.slice(0, block.index);
        const file = /\]\((src\/[^)#\s]+)\)/.exec(before)?.[1];
        return { pattern, file, code: block[1] ?? '' };
      });
    });
}

// True when the block is a run of whole lines of the file.
function isExcerpt(code: string, source: string): boolean {
  return code.trim() !== '' && `\n${source}`.includes(`\n${code}`);
}

// One line for each fragment that its linked file does not hold.
function fragmentsNotInTheirFile(section: string, read: ReadSource): string[] {
  return fragmentsIn(section).flatMap(({ pattern, file, code }) => {
    if (file === undefined) return [`${pattern}: no link to a file of src/`];
    const source = read(file);
    if (source === undefined) return [`${pattern}: ${file} is not a file`];
    return isExcerpt(code, source) ? [] : [`${pattern}: not found verbatim in ${file}`];
  });
}

// The pattern rows that have no fragment.
function rowsWithoutFragment(section: string): string[] {
  const shown = new Set(fragmentsIn(section).map((fragment) => fragment.pattern));
  return tableRows(section).filter((row) => !shown.has(row));
}

describe('README pattern fragments', () => {
  const section = patternSection(readme);

  it('should_find_every_fragment_in_its_linked_file_when_the_readme_is_read', () => {
    expect(fragmentsIn(section).length).toBeGreaterThan(0);
    expect(fragmentsNotInTheirFile(section, readSource)).toEqual([]);
  });

  it('should_give_each_pattern_row_a_fragment_when_the_readme_is_read', () => {
    expect(tableRows(section)).toEqual(expect.arrayContaining(['Strategy', 'Abstract Factory']));
    expect(rowsWithoutFragment(section)).toEqual([]);
  });

  const source = 'class A {\n  run(): void {\n    stop();\n  }\n}\n';
  const read: ReadSource = (file) => (file === 'src/a.ts' ? source : undefined);
  const sample = (link: string, code: string) =>
    [
      '| Pattern | Reason |',
      '| ------- | ------ |',
      '| State   | One.   |',
      '',
      '### Code fragments',
      '',
      '#### State',
      '',
      link,
      '',
      '```ts',
      code,
      '```',
    ].join('\n');

  it('should_report_nothing_when_a_sample_fragment_is_a_run_of_lines_of_its_file', () => {
    const good = sample('[a.ts](src/a.ts)', '  run(): void {\n    stop();\n  }');

    expect(fragmentsNotInTheirFile(good, read)).toEqual([]);
    expect(rowsWithoutFragment(good)).toEqual([]);
  });

  it.each([
    ['one changed byte', '  run(): void {\n    stop() ;\n  }'],
    ['a lost indent', 'run(): void {\n    stop();\n  }'],
    ['a skipped line', '  run(): void {\n  }'],
    ['a cut last line', '  run(): void {\n    stop('],
    ['no code', ''],
  ])('should_report_the_fragment_when_it_is_no_run_of_whole_lines_of_its_file', (_case, code) => {
    expect(fragmentsNotInTheirFile(sample('[a.ts](src/a.ts)', code), read)).toEqual([
      'State: not found verbatim in src/a.ts',
    ]);
  });

  it('should_report_the_fragment_when_its_link_names_no_file', () => {
    const broken = sample('[b.ts](src/b.ts)', '    stop();');

    expect(fragmentsNotInTheirFile(broken, read)).toEqual(['State: src/b.ts is not a file']);
  });

  it('should_report_the_fragment_when_it_has_no_link_to_src', () => {
    const broken = sample('No link.', '    stop();');

    expect(fragmentsNotInTheirFile(broken, read)).toEqual(['State: no link to a file of src/']);
  });

  it('should_report_the_row_when_the_table_has_a_pattern_with_no_fragment', () => {
    const broken = sample('[a.ts](src/a.ts)', '    stop();').replace(
      '| State   | One.   |',
      '| State   | One.   |\n| Facade  | Two.   |',
    );

    expect(rowsWithoutFragment(broken)).toEqual(['Facade']);
  });

  it('should_report_the_row_when_its_subsection_has_no_fenced_block', () => {
    const broken = sample('[a.ts](src/a.ts)', '    stop();').replaceAll('```', '');

    expect(rowsWithoutFragment(broken)).toEqual(['State']);
  });
});
