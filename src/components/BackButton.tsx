import { Icon } from "@/components/Icon";
import { router } from "expo-router";
import { Pressable } from "react-native";

// Кнопка «назад» в левом верхнем углу экрана
export function BackButton() {
  return (
    <Pressable
      onPress={() => router.back()}
      className="w-11 h-11 rounded-2xl bg-card dark:bg-card-night items-center justify-center self-start"
    >
      <Icon name="chevron-back" size={22} className="text-ink dark:text-ink-night" />
    </Pressable>
  );
}
