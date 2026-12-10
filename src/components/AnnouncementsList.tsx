import { AnnouncementCard } from "@/components/AnnouncementCard";
import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { SkeletonList } from "@/components/Skeleton";
import { deleteAnnouncement, getAnnouncements } from "@/lib/api/announcements";
import { useAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import { Announcement } from "@/types";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Text } from "react-native";

// Все объявления. Используется и как отдельный экран, и как вкладка администратора
export function AnnouncementsList({ withBack }: { withBack: boolean }) {
  const { profile } = useAuth();
  const [items, setItems] = useState<Announcement[] | null>(null);
  const [error, setError] = useState("");

  const canPost = profile?.role === "teacher" || profile?.role === "advisor" || profile?.role === "admin";

  const load = useCallback(() => {
    setError("");
    return getAnnouncements(100)
      .then(setItems)
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function handleDelete(id: number) {
    try {
      await deleteAnnouncement(id);
      load();
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }

  return (
    <Screen onRefresh={load}>
      {withBack ? <BackButton /> : null}
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Объявления</Text>

      {canPost ? (
        <Button title="Новое объявление" onPress={() => router.push("/announcements/new")} />
      ) : null}

      {error ? (
        <ErrorState text={error} onRetry={load} />
      ) : items === null ? (
        <SkeletonList />
      ) : items.length === 0 ? (
        <EmptyState title="Объявлений пока нет" />
      ) : (
        items.map((item) => (
          <AnnouncementCard
            key={item.id}
            item={item}
            onDelete={
              item.author_id === profile?.id || profile?.role === "admin"
                ? () => handleDelete(item.id)
                : undefined
            }
          />
        ))
      )}
    </Screen>
  );
}
