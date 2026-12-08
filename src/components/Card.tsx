import { ReactNode } from "react";
import { View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

type CardProps = {
  children: ReactNode;
  className?: string;
};

// Карточка мягко появляется при первом показе (анимация только при монтировании)
export function Card({ children, className = "" }: CardProps) {
  return (
    <Animated.View entering={FadeIn.duration(220)}>
      <View className={`bg-card rounded-2xl p-4 ${className}`}>{children}</View>
    </Animated.View>
  );
}
