import { AnnouncementCard } from "@/components/AnnouncementCard";
import { getAnnouncements } from "@/lib/api/announcements";
import { Announcement } from "@/types";
import { useAuth } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/roles";
import { Href, router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";

// Последние объявления на главной. Пустую ленту не показываем вовсе
export function AnnouncementsFeed({ limit = 2 }: { limit?: number }) {
  const { profile } = useAuth();
  const [items, setItems] = useState<Announcement[]>([]);

  useFocusEffect(
    useCallback(() => {
      getAnnouncements(limit)
        .then(setItems)
        .catch(() => setItems([]));
    }, [limit]),
  );

  if (items.length === 0) return null;

  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text className="text-ink dark:text-ink-night text-lg font-extrabold">Объявления</Text>
        <Pressable onPress={() => profile && router.navigate(`${ROLE_HOME[profile.role]}/news` as Href)} hitSlop={8}>
          <Text className="text-primary dark:text-primary-night font-semibold">Все</Text>
        </Pressable>
      </View>
      {items.map((item) => (
        <AnnouncementCard key={item.id} item={item} short />
      ))}
    </View>
  );
}
