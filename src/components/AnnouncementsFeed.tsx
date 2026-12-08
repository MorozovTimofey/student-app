import { AnnouncementCard } from "@/components/AnnouncementCard";
import { getAnnouncements } from "@/lib/api/announcements";
import { Announcement } from "@/types";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";

// Последние объявления на главной. Пустую ленту не показываем вовсе
export function AnnouncementsFeed({ limit = 2 }: { limit?: number }) {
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
        <Text className="text-ink text-lg font-extrabold">Объявления</Text>
        <Pressable onPress={() => router.push("/announcements/all")} hitSlop={8}>
          <Text className="text-primary font-semibold">Все</Text>
        </Pressable>
      </View>
      {items.map((item) => (
        <AnnouncementCard key={item.id} item={item} short />
      ))}
    </View>
  );
}
