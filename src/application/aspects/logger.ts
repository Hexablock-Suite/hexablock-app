import type { ElapsedTime } from '../../domain/shared/elapsed-time';
import { UseCaseError, type Result } from '../result';

// The record of one use case call (classes.md decision 37). It is immutable: every field is `readonly`.
// `useCase` names the use case of the call. An adapter that logs a failure that it survives names
// its own class there, as `LocalProgressRepository` does for a record that it sets aside (#474). A failed save of the counters of the achievements is
// a failed call of `CountMoveEvent` (issues #384 and #557).
// It holds data, never a message: the `Logger` adapter of layer 3 writes the text.
// `error` comes only from a failed `Result`.
// `elapsedMs` is the duration of the call. `LoggingAspect` measures it with the engine `Clock` (issue #343).
// `failedDeliveries` comes only from a success that carries failed deliveries (issue #342).
// `saveFailure` comes only from a success that carries a failed save of a saved game (#529).
export interface UseCaseLogEntry {
  readonly useCase: string;
  readonly outcome: 'success' | 'failure';
  readonly elapsedMs?: ElapsedTime;
  readonly error?: UseCaseError;
  readonly failedDeliveries?: readonly UseCaseError[];
  readonly saveFailure?: UseCaseError;
}

// Output port (classes.md decision 37). `ConsoleLogger` of layer 3 implements it.
export interface Logger {
  log(entry: UseCaseLogEntry): void;
}

// The frozen entry of one call from the name of the use case, its `Result` and its duration.
// With no `elapsedMs`, the entry has no duration.
// A success whose value carries failed deliveries gives an entry with a frozen copy of them.
// A success whose value carries a save failure gives an entry with it.
export function logEntryOf(
  useCase: string,
  result: Result<unknown>,
  elapsedMs?: ElapsedTime,
): UseCaseLogEntry {
  const time = elapsedMs === undefined ? {} : { elapsedMs };
  if (!result.ok)
    return Object.freeze({ useCase, outcome: 'failure', ...time, error: result.error });
  const failedDeliveries = failedDeliveriesOf(result.value);
  const saveFailure = saveFailureOf(result.value);
  return Object.freeze({
    useCase,
    outcome: 'success',
    ...time,
    ...(failedDeliveries.length === 0 ? {} : { failedDeliveries }),
    ...(saveFailure === undefined ? {} : { saveFailure }),
  });
}

// The save failure of the value of a success (#529). It reads the field `saveFailure` of any
// value, as `failedDeliveriesOf()` does. A value without a `UseCaseError` there gives none.
function saveFailureOf(value: unknown): UseCaseError | undefined {
  if (typeof value !== 'object' || value === null || !('saveFailure' in value)) return undefined;
  return value.saveFailure instanceof UseCaseError ? value.saveFailure : undefined;
}

// The failed deliveries of the value of a success (issue #342). This function reads the field
// `failedDeliveries` of any value, so the log names no use case and no response type.
// It keeps only the `UseCaseError` items. A value without the field gives an empty list.
function failedDeliveriesOf(value: unknown): readonly UseCaseError[] {
  if (typeof value !== 'object' || value === null || !('failedDeliveries' in value)) return [];
  const { failedDeliveries } = value;
  if (!Array.isArray(failedDeliveries)) return [];
  return Object.freeze(
    failedDeliveries.filter((item): item is UseCaseError => item instanceof UseCaseError),
  );
}
