import { Avatar } from "@/components/Avatar";
import { BackButton } from "@/components/BackButton";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { SkeletonList } from "@/components/Skeleton";
import { getContacts, startDirectChat } from "@/lib/api/chat";
import { getErrorMessage } from "@/lib/errors";
import { ROLE_NAMES } from "@/lib/roles";
import { ChatContact } from "@/types";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";

// Новый личный диалог. Список собеседников составляет сервер по правилам ролей
export default function NewChatScreen() {
  const [contacts, setContacts] = useState<ChatContact[] | null>(null);
  const [search, setSearch] = useState("");
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    getContacts()
      .then(setContacts)
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function open(contact: ChatContact) {
    setOpening(contact.user_id);
    try {
      const id = await startDirectChat(contact.user_id);
      // replace — «назад» из диалога ведёт в список чатов, а не сюда
      router.replace({
        pathname: "/chat/[id]",
        params: { id: String(id), title: contact.full_name, kind: "direct" },
      });
    } catch (e) {
      setError(getErrorMessage(e));
      setOpening(null);
    }
  }

  const query = search.trim().toLowerCase();
  const filtered = (contacts ?? []).filter(
    (c) =>
      query === "" ||
      c.full_name.toLowerCase().includes(query) ||
      (c.note ?? "").toLowerCase().includes(query),
  );

  return (
    <Screen>
      <BackButton />
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Новый диалог</Text>

      <View className="flex-row items-center bg-card dark:bg-card-night rounded-2xl px-4 gap-3">
        <Icon name="search-outline" size={18} className="text-muted dark:text-muted-night" />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Имя, группа или дисциплина"
          placeholderTextColor="#8C899E"
          className="flex-1 py-4 text-ink dark:text-ink-night"
        />
      </View>

      {error ? (
        <ErrorState text={error} onRetry={load} />
      ) : contacts === null ? (
        <SkeletonList count={3} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Никого не найдено"
          text="Писать можно преподавателям своих дисциплин, куратору и студентам своих групп"
        />
      ) : (
        <Card className="py-1">
          {filtered.map((contact, index) => (
            <Pressable
              key={contact.user_id}
              onPress={() => open(contact)}
              disabled={opening !== null}
              className={`flex-row items-center gap-3 py-3 ${index > 0 ? "border-t border-line dark:border-line-night" : ""}`}
            >
              <Avatar name={contact.full_name} />
              <View className="flex-1">
                <Text className="text-ink dark:text-ink-night font-bold" numberOfLines={1}>
                  {contact.full_name}
                </Text>
                <Text className="text-muted dark:text-muted-night text-xs" numberOfLines={1}>
                  {ROLE_NAMES[contact.role]}
                  {contact.note ? ` · ${contact.note}` : ""}
                </Text>
              </View>
              {opening === contact.user_id ? (
                <ActivityIndicator />
              ) : (
                <Icon name="chatbubble-outline" size={18} className="text-primary dark:text-primary-night" />
              )}
            </Pressable>
          ))}
        </Card>
      )}
    </Screen>
  );
}
