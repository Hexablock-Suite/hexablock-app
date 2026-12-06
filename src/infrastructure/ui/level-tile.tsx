import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { CellShape } from '../../adapters/board/board-layout';
import type { LevelChoice } from '../../adapters/level-selector-presenter';
import { FigureOutline } from './figure-stone';
import { Icon } from './icon-button';
import { useLoop } from './loop';
import { StarRow } from './stars';
import { palette, display } from './theme';
import { useTap } from './use-tap';

// The height of the side of a tile below its face.
const DEPTH = 7;
// The period of the breath of the open level.
const BREATH_MS = 1600;

// One level of the level selector (#679, LevelTile of the prototype): a flat tile in the shape of
// the chosen figure with the number of the level, and below it the stars of a completed level.
// A completed level takes the color of its game, the open level is sun-yellow and breathes so the
// eye finds it, and a locked level is pale with a lock and takes no press. A completed level also
// has a small leaderboard button on its corner (#47). The status of the level comes from the view
// model, which reads it from `ListLevels`, so the tile checks no rule. The screen reader reads the
// name, the status and the stars of the level as the name of the button.
export function LevelTile({
  level,
  shape,
  tone,
  leaderboardLabel,
  onStart,
  onBoard,
}: {
  readonly level: LevelChoice;
  readonly shape: CellShape;
  // The color of the game, for a completed level.
  readonly tone: string;
  readonly leaderboardLabel?: string;
  readonly onStart: () => void;
  readonly onBoard: () => void;
}) {
  const start = useTap(onStart);
  const board = useTap(onBoard);
  const open = level.playable && !level.completed;
  const face = level.completed ? tone : open ? palette.sun : palette.disabled;
  const breath = useLoop({ periodMs: BREATH_MS });
  const breathing = useAnimatedStyle(() => ({
    transform: [
      { scaleX: open ? 1 + 0.03 * breath.value : 1 },
      { scaleY: open ? 1 - 0.03 * breath.value : 1 },
    ],
  }));
  const label = [level.name, level.status, level.stars].filter(Boolean).join(', ');
  return (
    <View style={styles.tile}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !level.playable }}
        disabled={!level.playable}
        onPress={start}
        style={styles.press}
      >
        {({ pressed }) => (
          <>
            <Animated.View style={[styles.hex, breathing]}>
              <View style={{ transform: [{ translateY: pressed ? DEPTH / 2 : 0 }] }}>
                <FigureOutline
                  shape={shape}
                  below={DEPTH}
                  layers={[
                    { scale: 1, fill: face, drop: DEPTH },
                    { scale: 1, fill: palette.shade, drop: DEPTH },
                    { scale: 1, fill: face },
                    { scale: 0.62, fill: palette.sheen, drop: -shape.height * 0.12 },
                  ]}
                />
              </View>
              <View style={styles.number}>
                {level.playable ? (
                  <Text style={styles.numberText}>{level.levelNumber ?? level.name}</Text>
                ) : (
                  <Icon name="lock" size={26} color={palette.disabledInk} />
                )}
              </View>
            </Animated.View>
            {level.starCount === undefined ? (
              <View style={styles.noStars} />
            ) : (
              <StarRow count={level.starCount} sizes={[16, 18, 16]} />
            )}
          </>
        )}
      </Pressable>
      {leaderboardLabel === undefined ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${leaderboardLabel}, ${level.name}`}
          onPress={board}
          hitSlop={8}
          style={styles.board}
        >
          <Icon name="podium" size={18} color={palette.woodDark} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: 84,
  },
  press: {
    alignItems: 'center',
    gap: 2,
  },
  hex: {
    width: 76,
    height: 82,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: DEPTH,
  },
  numberText: {
    color: palette.ink,
    ...display,
    fontSize: 30,
  },
  noStars: {
    height: 22,
  },
  board: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    borderWidth: 2,
    borderColor: palette.trim,
    backgroundColor: palette.panel,
  },
});
