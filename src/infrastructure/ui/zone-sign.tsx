import { StyleSheet, Text, View } from 'react-native';

import type { GameChoice } from '../../adapters/home-presenter';
import { Icon } from './icon-button';
import { Ribbon } from './ribbon';
import { Signboard } from './signboard';
import { palette, space, display } from './theme';
import { LipButton } from './wood';

// The zone sign of the map (#679, WorldMap of the prototype): a wood sign that rises from the
// bottom of the map when the player taps a world. It shows the place of the world as its arched
// title, the game below it, the stars of the zone, the ribbon «Tu mejor N» or «Niveles N / M»,
// the one yellow action «Jugar», and below it the smaller «¿Cómo jugar?» (#187) and the global
// leaderboard of the game (#47). The close button sits at its top right. Every text comes from
// the view model of the map, which reads the text catalog (APP-FR-11).
export function ZoneSign({
  game,
  play,
  leaderboard,
  close,
  starsLabel,
  onPlay,
  onHowToPlay,
  onLeaderboard,
  onClose,
}: {
  readonly game: GameChoice;
  readonly play: string;
  readonly leaderboard: string;
  readonly close: string;
  readonly starsLabel: string;
  readonly onPlay: () => void;
  readonly onHowToPlay?: () => void;
  readonly onLeaderboard: () => void;
  readonly onClose: () => void;
}) {
  const ribbon = game.levels ?? game.best;
  return (
    <Signboard
      key={game.id}
      title={game.place}
      titleWidth={260}
      titleSize={28}
      enter="rise"
      close={{ label: close, onPress: onClose }}
      style={styles.sign}
    >
      <View accessibilityViewIsModal style={styles.content}>
        <Text style={styles.game}>{game.name}</Text>
        {game.stars === undefined ? null : (
          <View accessible accessibilityLabel={`${starsLabel} ${game.stars}`} style={styles.stars}>
            <Icon name="star" size={26} color={palette.starOn} />
            <Text style={styles.starCount}>{game.stars}</Text>
          </View>
        )}
        {ribbon === undefined ? null : (
          <View style={styles.ribbon}>
            <Ribbon label={ribbon.label} value={ribbon.value} />
          </View>
        )}
        <View style={styles.actions}>
          <LipButton label={play} look="sun" onPress={onPlay} />
          <View style={styles.secondary}>
            {onHowToPlay === undefined || game.tutorial === undefined ? null : (
              <LipButton label={game.tutorial.title} look="panel" small onPress={onHowToPlay} />
            )}
            <LipButton label={leaderboard} look="panel" small onPress={onLeaderboard} />
          </View>
        </View>
      </View>
    </Signboard>
  );
}

const styles = StyleSheet.create({
  sign: {
    width: '100%',
    maxWidth: 380,
    alignSelf: 'center',
  },
  content: {
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  game: {
    color: palette.ink,
    ...display,
    fontSize: 14,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  stars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    marginTop: space.sm,
  },
  starCount: {
    color: palette.ink,
    ...display,
    fontSize: 24,
  },
  ribbon: {
    marginTop: space.md,
  },
  actions: {
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.md,
  },
  secondary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space.sm,
  },
});
