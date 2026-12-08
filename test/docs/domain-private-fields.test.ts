/** @jest-environment node */
import path from 'node:path';
import ts from 'typescript';

import { fieldBaseline, type FieldEntry } from './domain-baseline';
import {
  applicationSources,
  domainDir,
  domainSources,
  exportedTypes,
  hasModifier,
  isPrivate,
  nameOf,
} from './domain-source';
import { storedValueReaders, type StoredReaderEntry } from './stored-value-readers';

// Rule R-domain-private-fields (issue #231): every attribute of a class of `src/domain/` is private,
// and no class has a getter (class of 2026-11-09, design decisions of 2026-11-12 and 2026-11-15).
// The gate reads the exported classes and interfaces of every `.ts` file under `src/domain/`.
// The field rule fails on a field that is not private: a public field, a public `readonly` field,
// a `protected` field, a public or `protected` parameter property, and a property of an interface.
// A field with the `private` modifier or a `#` name passes.
// A `static readonly` field passes: it is a constant of the class, such as an instance of
// a closed set (classes.md decision 45), not an attribute of an object.
// The get rule fails on a `get` accessor, on a method named `get`, and on a method whose name
// is `get` followed by an upper-case letter, such as `getScore()`. A private member passes.
// Only an entry of the baseline list (`domain-baseline.ts`) excuses a break, and each entry
// names the issue that removes it.
// Since issue #520 the field rule also reads the exported classes of every `.ts` file under
// `src/application/`: a public `readonly` field counts as a getter there too. It reads no interface
// there, because an interface of a request or an answer is a plain record. A class of
// `publicFieldClasses` keeps its public fields, and each entry gives its reason.
// Since issue #716 the gate also fails on a stored-value reader: a method of `src/domain/` that
// is not private and has only `return this.<field>;` as its body. A reader may exist only in the
// photo of a state and in the answer of a use case, and `stored-value-readers.ts` lists the
// readers that exist today, each with its reason. A reader that has no entry there fails.

type Rule = 'field' | 'get';
type FieldBreak = { rule: Rule; where: string };

const key = (found: FieldBreak) => `${found.rule} ${found.where}`;

// The class or the interface of a break.
const ownerOf = (found: FieldBreak) => found.where.split('.')[0];

// The classes of `src/application/` that keep a public field, each with its reason (issue #520).
// The gate lists the exceptions and not the value objects, because a list of value objects
// would miss the next one.
const publicFieldClasses: readonly { owner: string; reason: string }[] = [
  {
    owner: 'UseCaseError',
    reason:
      'The presenter reads the code of a failed use case, and the log reads its message and its cause (classes.md decision 28).',
  },
  {
    owner: 'AccountFailure',
    reason:
      'A failure of the account gateway is an Error, and keptSession() turns its code into the error of Register and Login.',
  },
  {
    owner: 'SyncFailure',
    reason:
      'A failure of the progress gateway is an Error, and SyncProgress turns its code into the error of the use case.',
  },
  {
    owner: 'LeaderboardFailure',
    reason:
      'A failure of the leaderboard gateway is an Error, and the two leaderboard use cases turn its code into their error.',
  },
];

// A method named `get`, or `get` followed by an upper-case letter.
const getterName = /^get($|[A-Z])/;

// The fields of a constructor that are not private: its parameter properties without `private`.
function constructorBreaks(owner: string, ctor: ts.ConstructorDeclaration): FieldBreak[] {
  return ctor.parameters
    .filter((parameter) => ts.isParameterPropertyDeclaration(parameter, ctor))
    .filter((parameter) => !isPrivate(parameter))
    .map((parameter) => ({ rule: 'field', where: `${owner}.${nameOf(parameter)}` }));
}

function memberBreaks(owner: string, member: ts.Node): FieldBreak[] {
  // A private constructor can still declare a public parameter property.
  if (ts.isConstructorDeclaration(member)) return constructorBreaks(owner, member);
  if (isPrivate(member)) return [];
  const where = `${owner}.${nameOf(member as ts.NamedDeclaration)}`;
  if (ts.isPropertyDeclaration(member)) {
    const constant =
      hasModifier(member, ts.SyntaxKind.StaticKeyword) &&
      hasModifier(member, ts.SyntaxKind.ReadonlyKeyword);
    return constant ? [] : [{ rule: 'field', where }];
  }
  if (ts.isPropertySignature(member)) return [{ rule: 'field', where }];
  if (ts.isGetAccessor(member)) return [{ rule: 'get', where }];
  const method = ts.isMethodDeclaration(member) || ts.isMethodSignature(member);
  return method && getterName.test(nameOf(member)) ? [{ rule: 'get', where }] : [];
}

// The breaks in a set of source files, each named by its path. Each place is listed once.
// With `classesOnly`, the scan skips the interfaces.
function fieldBreaksIn(files: Record<string, string>, classesOnly = false): FieldBreak[] {
  const breaks = Object.entries(files).flatMap(([file, text]) =>
    exportedTypes(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true))
      .filter((type) => !classesOnly || ts.isClassDeclaration(type))
      .flatMap((type) =>
        (type.members as readonly ts.Node[]).flatMap((member) =>
          memberBreaks(type.name?.text ?? 'default', member),
        ),
      ),
  );
  return [...new Map(breaks.map((found) => [key(found), found])).values()];
}

// The breaks of the field rule in the classes of `src/application/`, the excused classes included.
function applicationBreaksIn(files: Record<string, string>): FieldBreak[] {
  return fieldBreaksIn(files, true).filter((found) => found.rule === 'field');
}

// The breaks of the classes that `publicFieldClasses` does not excuse.
function unlisted(breaks: FieldBreak[]): FieldBreak[] {
  const owners = new Set(publicFieldClasses.map((entry) => entry.owner));
  return breaks.filter((found) => !owners.has(ownerOf(found)));
}

// Removes the parentheses and the casts around an expression, such as `(this.items as Items)!`.
function unwrapped(expression: ts.Expression): ts.Expression {
  return ts.isParenthesizedExpression(expression) ||
    ts.isAsExpression(expression) ||
    ts.isNonNullExpression(expression) ||
    ts.isSatisfiesExpression(expression)
    ? unwrapped(expression.expression)
    : expression;
}

// A method whose body is only `return this.<field>;`.
function returnsStoredField(method: ts.MethodDeclaration): boolean {
  const [only, ...rest] = method.body?.statements ?? [];
  if (only === undefined || rest.length > 0 || !ts.isReturnStatement(only)) return false;
  const value = only.expression === undefined ? undefined : unwrapped(only.expression);
  return (
    value !== undefined &&
    ts.isPropertyAccessExpression(value) &&
    value.expression.kind === ts.SyntaxKind.ThisKeyword
  );
}

// The place of a stored-value reader of an exported class, as `Class.method`.
// A reader is a method that is not private and has only `return this.<field>;` as its body.
// The return may sit in parentheses or carry a cast, such as `return (this.items as Items);`.
function storedReadersIn(files: Record<string, string>): string[] {
  const readers = Object.entries(files).flatMap(([file, text]) =>
    exportedTypes(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true))
      .filter(ts.isClassDeclaration)
      .flatMap((type) =>
        type.members
          .filter(ts.isMethodDeclaration)
          .filter((method) => !isPrivate(method) && returnsStoredField(method))
          .map((method) => `${type.name?.text ?? 'default'}.${nameOf(method)}`),
      ),
  );
  return [...new Set(readers)];
}

// The readers of a scan that the list does not name.
function unlistedReaders(readers: string[], list: readonly StoredReaderEntry[]): string[] {
  const named = new Set(list.map((entry) => entry.where));
  return readers.filter((where) => !named.has(where));
}

// The scan of `src/domain/` and `src/application/` is the same for every test, so it runs once.
let scannedBreaks: FieldBreak[] | undefined;
function codeBreaks(): FieldBreak[] {
  scannedBreaks ??= [
    ...fieldBreaksIn(domainSources()),
    ...unlisted(applicationBreaksIn(applicationSources())),
  ];
  return scannedBreaks;
}

function unexcused(breaks: FieldBreak[], baseline: readonly FieldEntry[]): FieldBreak[] {
  const excused = new Set(baseline.map(key));
  return breaks.filter((found) => !excused.has(key(found)));
}

const fixture = (source: string) => ({ [path.join(domainDir, 'engine/fixture.ts')]: source });

describe('private fields of the domain and the application', () => {
  it('should_fail_the_field_gate_when_a_field_is_not_private', () => {
    const source = [
      'export class Ledger {',
      '  total: Score;',
      '  readonly owner: Owner;',
      '  protected kept: Score;',
      '  static count: Count;',
      '  constructor(public readonly first: Score, protected second: Score, readonly third: Score) {}',
      '}',
      'export interface LedgerPhoto {',
      '  readonly total: Score;',
      '  balance: Score;',
      '}',
    ].join('\n');

    expect(fieldBreaksIn(fixture(source))).toEqual([
      { rule: 'field', where: 'Ledger.total' },
      { rule: 'field', where: 'Ledger.owner' },
      { rule: 'field', where: 'Ledger.kept' },
      { rule: 'field', where: 'Ledger.count' },
      { rule: 'field', where: 'Ledger.first' },
      { rule: 'field', where: 'Ledger.second' },
      { rule: 'field', where: 'Ledger.third' },
      { rule: 'field', where: 'LedgerPhoto.total' },
      { rule: 'field', where: 'LedgerPhoto.balance' },
    ]);
  });

  it('should_pass_the_field_gate_when_a_field_is_private', () => {
    const source = [
      'export class Vault {',
      '  private total: Score;',
      '  private readonly owner: Owner;',
      '  #code: Code;',
      '  private static readonly byName = new Map();',
      '  private constructor(private readonly first: Score) {}',
      '}',
      'class Hidden {',
      '  readonly open: Score;',
      '}',
    ].join('\n');

    expect(fieldBreaksIn(fixture(source))).toEqual([]);
  });

  // A `static readonly` field is a constant of the class, such as an instance of a closed set
  // (classes.md decision 45). It is not an attribute of an object.
  it('should_pass_the_field_gate_when_a_static_readonly_field_holds_an_instance_of_a_closed_set', () => {
    const source = [
      'export class Phase {',
      "  static readonly playing = new Phase('playing');",
      '  private constructor(private readonly name: string) {}',
      '}',
    ].join('\n');

    expect(fieldBreaksIn(fixture(source))).toEqual([]);
  });

  it('should_fail_the_get_gate_when_a_member_is_a_get_accessor_or_a_get_method', () => {
    const source = [
      'export class Board {',
      '  get size(): Count {',
      '    return this.count;',
      '  }',
      '  get(at: Coord): Cell {',
      '    return this.cell;',
      '  }',
      '  getScore(): Score {',
      '    return this.score;',
      '  }',
      '  getaway(): void {}',
      '  target(): Coord {',
      '    return this.at;',
      '  }',
      '  private getHidden(): Cell {',
      '    return this.cell;',
      '  }',
      '}',
      'export interface ReadonlyBoard {',
      '  get(at: Coord): Cell;',
      '  getCells(): Cell[];',
      '  gets(): void;',
      '}',
    ].join('\n');

    expect(fieldBreaksIn(fixture(source))).toEqual([
      { rule: 'get', where: 'Board.size' },
      { rule: 'get', where: 'Board.get' },
      { rule: 'get', where: 'Board.getScore' },
      { rule: 'get', where: 'ReadonlyBoard.get' },
      { rule: 'get', where: 'ReadonlyBoard.getCells' },
    ]);
  });

  // The code has no break since issue #245. So the test adds a public field to a copy of the text
  // of a file in the deepest folder of the domain, and the scan of the whole code finds only it.
  it('should_read_every_ts_file_of_the_domain_when_the_code_is_scanned', () => {
    const sources = domainSources();
    const deep = path.join(domainDir, 'variants/hexa-lines/lines-state.ts');
    const opened = {
      ...sources,
      [deep]: `${sources[deep]}\nexport class Opened {\n  readonly streak: Streak;\n}\n`,
    };

    expect(Object.keys(sources)).toContain(deep);
    expect(unexcused(fieldBreaksIn(opened), fieldBaseline)).toEqual([
      { rule: 'field', where: 'Opened.streak' },
    ]);
  });

  it('should_fail_when_a_domain_method_returns_a_stored_field_and_is_not_in_the_list', () => {
    const source = [
      'export class Ledger {',
      '  private total: Score;',
      '  private readonly items: Items;',
      '  leadsTo(): Outcome {',
      '    return this.outcome;',
      '  }',
      '  itemsOf(): Items {',
      '    return (this.items as Items);',
      '  }',
      '  hiddenCode(): Code {',
      '    return this.#code;',
      '  }',
      '  protected scoreSoFar(): Score {',
      '    return this.total;',
      '  }',
      '}',
    ].join('\n');

    expect(unlistedReaders(storedReadersIn(fixture(source)), storedValueReaders)).toEqual([
      'Ledger.leadsTo',
      'Ledger.itemsOf',
      'Ledger.hiddenCode',
      'Ledger.scoreSoFar',
    ]);
  });

  it('should_pass_when_a_domain_method_does_more_than_return_a_stored_field', () => {
    const source = [
      'export class Ledger {',
      '  private total: Score;',
      '  private static kept: Score;',
      '  private hidden(): Score {',
      '    return this.total;',
      '  }',
      '  doubled(): Score {',
      '    return this.total.plus(this.total);',
      '  }',
      '  part(): Score {',
      '    return this.total.part;',
      '  }',
      '  remember(): Score {',
      '    this.touched = true;',
      '    return this.total;',
      '  }',
      '  fresh(): Score {',
      '    return Ledger.kept;',
      '  }',
      '  noReturn(): void {',
      '    this.total;',
      '  }',
      '  bare(): void {',
      '    return;',
      '  }',
      '}',
      'export interface LedgerPhoto {',
      '  scoreSoFar(): Score;',
      '}',
      'class Hidden {',
      '  leadsTo(): Outcome {',
      '    return this.outcome;',
      '  }',
      '}',
    ].join('\n');

    expect(storedReadersIn(fixture(source))).toEqual([]);
  });

  it('should_pass_when_a_stored_reader_has_an_entry_in_the_list', () => {
    const source = [
      'export class Resolution {',
      '  leadsTo(): Outcome {',
      '    return this.outcome;',
      '  }',
      '}',
    ].join('\n');

    expect(storedReadersIn(fixture(source))).toEqual(['Resolution.leadsTo']);
    expect(unlistedReaders(storedReadersIn(fixture(source)), storedValueReaders)).toEqual([]);
  });

  it('should_list_every_stored_reader_of_the_domain_when_the_list_is_read', () => {
    expect(unlistedReaders(storedReadersIn(domainSources()), storedValueReaders)).toEqual([]);
  });

  it('should_keep_no_entry_that_the_code_lacks_when_the_stored_reader_list_is_read', () => {
    const inCode = new Set(storedReadersIn(domainSources()));
    const names = storedValueReaders.map((entry) => entry.where);

    expect(storedValueReaders.filter((entry) => !inCode.has(entry.where))).toEqual([]);
    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([]);
    expect(storedValueReaders.filter((entry) => entry.reason.trim() === '')).toEqual([]);
    expect(
      storedValueReaders.filter((entry) => !['photo', 'answer', 'other'].includes(entry.place)),
    ).toEqual([]);
  });

  it('should_list_every_break_of_the_domain_and_the_application_when_the_baseline_is_read', () => {
    expect(unexcused(codeBreaks(), fieldBaseline)).toEqual([]);
  });

  it('should_keep_no_entry_that_the_code_lacks_when_the_baseline_is_read', () => {
    const inCode = new Set(codeBreaks().map(key));
    const keys = fieldBaseline.map(key);

    expect(fieldBaseline.filter((entry) => !inCode.has(key(entry)))).toEqual([]);
    expect(keys.filter((entry, index) => keys.indexOf(entry) !== index)).toEqual([]);
    // Each excused class of `src/application/` still has a public field.
    const owners = new Set(applicationBreaksIn(applicationSources()).map(ownerOf));
    expect(publicFieldClasses.filter((entry) => !owners.has(entry.owner))).toEqual([]);
  });
});
