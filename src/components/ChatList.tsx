import { Avatar, GroupAvatar } from "@/components/Avatar";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { SkeletonList } from "@/components/Skeleton";
import { getConversations } from "@/lib/api/chat";
import { useAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import { formatChatTime } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { ConversationRow } from "@/types";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";

// Вкладка «Чат»: все мои диалоги, новые сверху
export function ChatList() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<ConversationRow[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    return getConversations()
      .then(setRows)
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  // Пока вкладка открыта — слушаем новые сообщения и обновляем список
  useFocusEffect(
    useCallback(() => {
      load();
      const channel = supabase
        .channel("chat-list")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () =>
          load(),
        )
        .subscribe();
      return () => {
        supabase.removeChannel(channel);
      };
    }, [load]),
  );

  function preview(row: ConversationRow) {
    if (!row.last_body) return "Сообщений пока нет";
    if (row.last_is_mine) return `Вы: ${row.last_body}`;
    // в общих чатах подписываем автора, в личных — понятно и так
    if (row.kind !== "direct" && row.last_author_name) {
      const firstName = row.last_author_name.split(" ")[1] ?? row.last_author_name;
      return `${firstName}: ${row.last_body}`;
    }
    return row.last_body;
  }

  return (
    <Screen onRefresh={load}>
      <View className="flex-row items-center justify-between">
        <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Сообщения</Text>
        {profile?.role !== "admin" ? (
          <Pressable
            onPress={() => router.push("/chat/new")}
            className="w-11 h-11 rounded-2xl bg-primary dark:bg-primary-night items-center justify-center"
          >
            <Icon name="create-outline" size={20} className="text-white" />
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <ErrorState text={error} onRetry={load} />
      ) : rows === null ? (
        <SkeletonList count={4} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Диалогов пока нет"
          text="Чаты групп и дисциплин появятся, когда вас запишут. Личный диалог — кнопка сверху"
        />
      ) : (
        <Card className="py-1">
          {rows.map((row, index) => (
            <Pressable
              key={row.id}
              onPress={() =>
                router.push({
                  pathname: "/chat/[id]",
                  params: { id: String(row.id), title: row.title, kind: row.kind },
                })
              }
              className={`flex-row items-center gap-3 py-3 ${index > 0 ? "border-t border-line dark:border-line-night" : ""}`}
            >
              {row.kind === "direct" ? (
                <Avatar name={row.title} />
              ) : (
                <GroupAvatar icon={row.kind === "group" ? "people" : "book"} />
              )}
              <View className="flex-1 gap-0.5">
                <View className="flex-row items-center gap-2">
                  <Text className="text-ink dark:text-ink-night font-bold flex-1" numberOfLines={1}>
                    {row.title}
                  </Text>
                  {row.last_at ? (
                    <Text className="text-muted dark:text-muted-night text-xs">{formatChatTime(row.last_at)}</Text>
                  ) : null}
                </View>
                <View className="flex-row items-center gap-2">
                  <Text
                    className={`flex-1 text-sm ${row.unread > 0 ? "text-ink dark:text-ink-night font-semibold" : "text-muted dark:text-muted-night"}`}
                    numberOfLines={1}
                  >
                    {preview(row)}
                  </Text>
                  {row.unread > 0 ? (
                    <View className="min-w-5 h-5 px-1.5 rounded-full bg-primary dark:bg-primary-night items-center justify-center">
                      <Text className="text-white text-xs font-bold">
                        {row.unread > 99 ? "99+" : row.unread}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </Pressable>
          ))}
        </Card>
      )}
    </Screen>
  );
}
