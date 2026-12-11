import { useTheme } from "@/lib/theme";
import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

type SkeletonProps = {
  height?: number;
  width?: number | `${number}%`;
  radius?: number;
};

// «Скелет» загрузки: серая плашка, которая мягко пульсирует, пока данные едут
export function Skeleton({ height = 16, width = "100%", radius = 12 }: SkeletonProps) {
  const { colors } = useTheme();
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: 700 }), -1, true);
  }, [opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[{ height, width, borderRadius: radius, backgroundColor: colors.line }, style]}
    />
  );
}

// Заглушка списка: несколько карточек-скелетов
export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <View className="gap-4">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} className="bg-card dark:bg-card-night rounded-2xl p-4 gap-3">
          <Skeleton height={18} width="60%" />
          <Skeleton height={12} width="90%" />
          <Skeleton height={12} width="40%" />
        </View>
      ))}
    </View>
  );
}
