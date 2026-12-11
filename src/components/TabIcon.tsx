import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { ColorValue } from "react-native";

type IconName = ComponentProps<typeof Ionicons>["name"];

// Иконка вкладки: цвет и размер передаёт сама панель вкладок
export function tabIcon(name: IconName) {
  function TabBarIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} color={color as string} size={size} />;
  }
  return TabBarIcon;
}
