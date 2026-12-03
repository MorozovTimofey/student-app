import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text } from "react-native";

type FileRowProps = {
  name: string;
  onPress?: () => void; // открыть файл
  onRemove?: () => void; // убрать выбранный файл
};

export function FileRow({ name, onPress, onRemove }: FileRowProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className="flex-row items-center bg-white border border-line rounded-2xl px-4 py-3 gap-3"
    >
      <Ionicons name="document-outline" size={20} color="#4B3BF0" />
      <Text className="text-ink font-semibold flex-1" numberOfLines={1}>
        {name}
      </Text>
      {onRemove ? (
        <Pressable onPress={onRemove} hitSlop={8}>
          <Ionicons name="close" size={18} color="#5E5B72" />
        </Pressable>
      ) : null}
    </Pressable>
  );
}
