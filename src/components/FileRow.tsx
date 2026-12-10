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
      className="flex-row items-center bg-card dark:bg-card-night border border-line dark:border-line-night rounded-2xl px-4 py-3 gap-3"
    >
      <Icon name="document-outline" size={20} className="text-primary dark:text-primary-night" />
      <Text className="text-ink dark:text-ink-night font-semibold flex-1" numberOfLines={1}>
        {name}
      </Text>
      {onRemove ? (
        <Pressable onPress={onRemove} hitSlop={8}>
          <Icon name="close" size={18} className="text-muted dark:text-muted-night" />
        </Pressable>
      ) : null}
    </Pressable>
  );
}
