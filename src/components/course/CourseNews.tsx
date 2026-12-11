import { AnnouncementCard } from "@/components/AnnouncementCard";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { SkeletonList } from "@/components/Skeleton";
import { getAnnouncements } from "@/lib/api/announcements";
import { useAuth } from "@/lib/auth";
import { Announcement } from "@/types";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";

// Объявления этой дисциплины
export function CourseNews({ courseId, forTeacher }: { courseId: number; forTeacher: boolean }) {
  const { profile } = useAuth();
  const [items, setItems] = useState<Announcement[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      getAnnouncements(100)
        .then((all) => setItems(all.filter((a) => a.course_id === courseId)))
        .catch(() => setItems([]));
    }, [courseId]),
  );

  return (
    <View className="gap-4">
      {forTeacher ? (
        <Button
          title="Новое объявление"
          onPress={() =>
            router.push({ pathname: "/announcements/new", params: { courseId: String(courseId) } })
          }
        />
      ) : null}
      {items === null ? (
        <SkeletonList />
      ) : items.length === 0 ? (
        <EmptyState title="Объявлений по дисциплине нет" />
      ) : (
        items.map((item) => (
          <AnnouncementCard
            key={item.id}
            item={item}
            onEdit={
              item.author_id === profile?.id
                ? () =>
                    router.push({
                      pathname: "/announcements/new",
                      params: { id: String(item.id) },
                    })
                : undefined
            }
          />
        ))
      )}
    </View>
  );
}
