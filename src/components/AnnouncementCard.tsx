import { Card } from "@/components/Card";
import { Icon } from "@/components/Icon";
import { Pill } from "@/components/Pill";
import { formatChatTime } from "@/lib/format";
import { Announcement } from "@/types";
import { Pressable, Text, View } from "react-native";

type AnnouncementCardProps = {
  item: Announcement;
  short?: boolean; // в ленте на главной — только начало текста
  onDelete?: () => void; // есть — показываем корзину
  onEdit?: () => void; // есть — показываем карандаш
};

const SCOPE_TONES = { all: "accent", group: "primary", course: "neutral" } as const;

export function AnnouncementCard({ item, short = false, onDelete, onEdit }: AnnouncementCardProps) {
  return (
    <Card className="gap-2">
      <View className="flex-row items-center gap-2">
        <Pill label={item.target_name} tone={SCOPE_TONES[item.scope]} />
        <View className="flex-1" />
        <Text className="text-muted dark:text-muted-night text-xs">{formatChatTime(item.created_at)}</Text>
        {onEdit ? (
          <Pressable onPress={onEdit} hitSlop={8}>
            <Icon name="create-outline" size={16} className="text-muted dark:text-muted-night" />
          </Pressable>
        ) : null}
        {onDelete ? (
          <Pressable onPress={onDelete} hitSlop={8}>
            <Icon name="trash-outline" size={16} className="text-muted dark:text-muted-night" />
          </Pressable>
        ) : null}
      </View>
      <Text className="text-ink dark:text-ink-night text-lg font-bold">{item.title}</Text>
      {item.body ? (
        <Text className="text-ink dark:text-ink-night" numberOfLines={short ? 3 : undefined}>
          {item.body}
        </Text>
      ) : null}
      <Text className="text-muted dark:text-muted-night text-xs">{item.author_name}</Text>
    </Card>
  );
}
