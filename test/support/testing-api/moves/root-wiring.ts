import { CompositionRoot } from '../../../../src/infrastructure/composition-root';
import { RecordingLogger } from '../../application/recording-logger';
import { ManualClock } from '../../engine/manual-clock';

// The composition root of the move Testing APIs (issue #495). Its clock does not move,
// and its logger writes nothing to the console.
export function movesRoot(): CompositionRoot {
  return new CompositionRoot({ clock: new ManualClock(), logger: new RecordingLogger() });
}
