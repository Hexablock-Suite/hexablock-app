import type { SoundControlModel } from '../../adapters/home-presenter';
import { IconButton } from './icon-button';

// The sound control of the settings (APP-FR-10, issue #50): one switch that mutes the effects and
// the music. Since #679 it is the round icon button of the prototype, in the settings sign and in
// the pause sign: the speaker when the sound plays, the crossed speaker when it is muted. The
// screen reader reads the label of the control, a text of the catalog, as the name of the switch,
// which is on when the sound is not muted. A tap asks for the other state.
export function SoundButton({
  control,
  onChoose,
}: {
  readonly control: SoundControlModel;
  readonly onChoose: (muted: boolean) => void;
}) {
  const { label, muted } = control;
  return (
    <IconButton
      icon={muted ? 'mute' : 'sound'}
      label={label}
      look="panel"
      round
      checked={!muted}
      onPress={() => onChoose(!muted)}
    />
  );
}
