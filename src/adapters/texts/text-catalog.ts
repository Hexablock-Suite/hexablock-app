import type { Language, Settings } from '../../application/ports/settings';
import { onlyValue } from '../delivered';
import { en } from './en';
import { es } from './es';

// The typed text catalog of the app (APP-FR-11, issue #154). A screen shows a text
// through its key, never through a literal text. Rule R-text-catalog in `AGENTS.md`.

// The key of one visible text. It joins the keys of both languages. So the type check
// fails when one language lacks a key of the other.
export type TextKey = keyof typeof es | keyof typeof en;

export type Texts = Readonly<Record<TextKey, string>>;

// The player chooses the language in the settings (#163), and the type check asks for the texts
// of each language of `Settings`.
export const textCatalog: Readonly<Record<Language, Texts>> = { es, en };

// The language of the texts that `settings` chooses. It is an adapter of the edge, so it receives
// the language with `deliverTo()` (rule R-no-delivery-call).
export function languageOf(settings: Settings): Language {
  return onlyValue<Language>((keep) =>
    settings.deliverTo({ receive: (language) => keep(language) }),
  );
}
