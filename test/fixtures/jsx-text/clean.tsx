// Right example for test/gates/jsx-text-gate.test.ts: every text comes from a value.
// White space between tags, a string attribute and a part with no letter, such as the slash
// between two numbers, are not visible texts of this gate.
import { Text, View } from 'react-native';

export function CatalogScreen({
  title,
  score,
  goals,
}: {
  title: string;
  score: number;
  goals: number;
}) {
  return (
    <View testID="catalog-screen">
      <Text>{title}</Text>
      <Text>
        {title}{' '}{score}
      </Text>
      <Text>{`${title} ${score}`}</Text>
      <Text>{`${score} / ${goals}`}</Text>
    </View>
  );
}
