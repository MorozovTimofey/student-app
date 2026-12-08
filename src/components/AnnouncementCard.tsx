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
};

const SCOPE_TONES = { all: "accent", group: "primary", course: "neutral" } as const;

export function AnnouncementCard({ item, short = false, onDelete }: AnnouncementCardProps) {
  return (
    <Card className="gap-2">
      <View className="flex-row items-center gap-2">
        <Pill label={item.target_name} tone={SCOPE_TONES[item.scope]} />
        <View className="flex-1" />
        <Text className="text-muted text-xs">{formatChatTime(item.created_at)}</Text>
        {onDelete ? (
          <Pressable onPress={onDelete} hitSlop={8}>
            <Icon name="trash-outline" size={16} className="text-muted" />
          </Pressable>
        ) : null}
      </View>
      <Text className="text-ink text-lg font-bold">{item.title}</Text>
      {item.body ? (
        <Text className="text-ink" numberOfLines={short ? 3 : undefined}>
          {item.body}
        </Text>
      ) : null}
      <Text className="text-muted text-xs">{item.author_name}</Text>
    </Card>
  );
}
