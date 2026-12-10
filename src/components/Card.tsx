import { ReactNode } from "react";
import { View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

type CardProps = {
  children: ReactNode;
  className?: string;
};

// Карточка мягко появляется при первом показе (анимация только при монтировании).
// Если передан свой фон (bg-…), стандартный белый не добавляем — иначе два фона спорят
export function Card({ children, className = "" }: CardProps) {
  const ownBackground = /(^|\s)bg-/.test(className);
  const background = ownBackground ? "" : "bg-card dark:bg-card-night";
  return (
    <Animated.View entering={FadeIn.duration(220)}>
      <View className={`${background} rounded-2xl p-4 ${className}`}>{children}</View>
    </Animated.View>
  );
}
