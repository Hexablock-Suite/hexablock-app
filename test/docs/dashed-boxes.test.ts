/** @jest-environment node */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { repoRoot } from '../support/run-tool';

// The course draws an aggregate with a dashed frame, and the app has no aggregate. So a view draws
// no dashed box, with one exception: the box of the type parameters of a class, which is UML
// template notation (docs/architecture/classes.md, decision 74). A plate with no border groups the
// classes of a pattern, and a reference box and an extension box have a solid border.
const viewFolders = [
  'docs/architecture/classes/views',
  'docs/architecture/extensibility/views',
  'docs/architecture/layers/views',
  'docs/architecture/flows/views',
];

// Returns every view source, as a path from the root of the repository.
function views(): string[] {
  return viewFolders.flatMap((folder) =>
    readdirSync(path.join(repoRoot, folder))
      .filter((name) => name.endsWith('.html'))
      .map((name) => path.join(folder, name)),
  );
}

// A type parameter is `T` alone or `T` and words, such as `TCellView`. A box of type parameters
// starts with one, or with the words «type arguments». A legend names the box in words.
const typeParameters =
  /^(?:T(?:[A-Z][a-z]*)*(?=[,\s]|$)|«type arguments»|.* box · type parameters$)/;

// Returns each dashed rectangle that holds no type parameters, as `<line> <first text>`.
function dashedBoxes(html: string): string[] {
  return [...html.matchAll(/<rect\b[^>]*\sstroke-dasharray=[^>]*>/g)].flatMap((rect) => {
    const after = html.slice(rect.index + rect[0].length);
    const text = /<text\b[^>]*>([^<]*)/.exec(after)?.[1].trim().replace(/\s+/g, ' ') ?? '';
    const line = html.slice(0, rect.index).split('\n').length;
    return typeParameters.test(text) ? [] : [`${line} ${text}`];
  });
}

describe('dashed boxes of the views', () => {
  it('should_list_no_box_when_every_dashed_box_holds_type_parameters', () => {
    const found = views().flatMap((view) =>
      dashedBoxes(readFileSync(path.join(repoRoot, view), 'utf8')).map((box) => `${view}:${box}`),
    );
    expect(found).toEqual([]);
  });

  it('should_list_the_frame_and_the_reference_box_when_a_view_draws_them_with_dashes', () => {
    const view = [
      '<rect fill="none" stroke-dasharray="4,4" />',
      '<text x="12">STRATEGY · §3.3 · D1</text>',
      '<rect fill="#ffffff" stroke-dasharray="4,3" />',
      '<text x="12">TCell, TCoord</text>',
      '<rect fill="#ffffff" stroke-dasharray="4,3" />',
      '<text x="12">Turns</text>',
      '<rect fill="#ffffff" />',
      '<text x="12">PART 1 · VIEW 1</text>',
    ].join('\n');
    expect(dashedBoxes(view)).toEqual(['1 STRATEGY · §3.3 · D1', '5 Turns']);
  });
});
