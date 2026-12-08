import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable } from "react-native";

// Кнопка «назад» в левом верхнем углу экрана
export function BackButton() {
  return (
    <Pressable
      onPress={() => router.back()}
      className="w-11 h-11 rounded-2xl bg-white items-center justify-center self-start"
    >
      <Ionicons name="chevron-back" size={22} color="#15132B" />
    </Pressable>
  );
}
