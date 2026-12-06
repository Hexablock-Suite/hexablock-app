import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { IconButton } from './icon-button';
import { display, palette, space } from './theme';
import { WoodSign } from './wood';

// The width of a small icon button of the bar, so the title stays in the middle of the screen.
const SIDE = 44;

// The bar at the top of a screen (#678), where a mobile player looks for the way back and the
// settings: the small back icon button of the light panel at the top left, as the menu screens of
// the team prototype have it, with its label from the text catalog, the title of the screen on a
// wood sign in the middle, and `right`, the small buttons of the top right, if any.
// A screen with no way back, as the home screen, passes no `back`. The title is the header of the
// screen for the screen reader.
export function TopBar({
  title,
  back,
  right,
}: {
  readonly title?: string;
  readonly back?: { readonly label: string; readonly onPress: () => void };
  readonly right?: ReactNode;
}) {
  return (
    <View style={styles.bar}>
      <View style={styles.side}>
        {back === undefined ? null : (
          <IconButton
            icon="back"
            label={back.label}
            look="panel"
            size="sm"
            onPress={back.onPress}
          />
        )}
      </View>
      {title === undefined ? (
        <View style={styles.middle} />
      ) : (
        <WoodSign style={styles.middle}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
        </WoodSign>
      )}
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  side: {
    minWidth: SIDE,
    flexDirection: 'row',
    gap: space.sm,
  },
  right: {
    justifyContent: 'flex-end',
  },
  middle: {
    flexShrink: 1,
  },
  title: {
    ...display,
    color: palette.ink,
    fontSize: 22,
    textAlign: 'center',
  },
});
