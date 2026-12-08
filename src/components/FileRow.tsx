import { Icon } from "@/components/Icon";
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
      className="flex-row items-center bg-card border border-line rounded-2xl px-4 py-3 gap-3"
    >
      <Icon name="document-outline" size={20} className="text-primary" />
      <Text className="text-ink font-semibold flex-1" numberOfLines={1}>
        {name}
      </Text>
      {onRemove ? (
        <Pressable onPress={onRemove} hitSlop={8}>
          <Icon name="close" size={18} className="text-muted" />
        </Pressable>
      ) : null}
    </Pressable>
  );
}
