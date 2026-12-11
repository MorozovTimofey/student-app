import { Avatar } from "@/components/Avatar";
import { BackButton } from "@/components/BackButton";
import { Icon } from "@/components/Icon";
import { getMembers, getMessages, markRead, sendMessage } from "@/lib/api/chat";
import { openFile, pickFile, PickedFile } from "@/lib/api/files";
import { useAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import { formatChatDay, formatTime, isSameDay, plural } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/lib/theme";
import { useUnread } from "@/lib/unread";
import { ChatMember, Message } from "@/types";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function ConversationScreen() {
  const { id, title, kind } = useLocalSearchParams<{ id: string; title: string; kind: string }>();
  const conversationId = Number(id);
  const isDirect = kind === "direct";

  const { profile } = useAuth();
  const { colors } = useTheme();
  const { refresh: refreshUnread } = useUnread();
  const insets = useSafeAreaInsets();

  const [messages, setMessages] = useState<Message[] | null>(null); // по возрастанию времени
  const [members, setMembers] = useState<ChatMember[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [text, setText] = useState("");
  const [file, setFile] = useState<PickedFile | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  // Прочитал — сервер запомнил время, значок на вкладке обновился
  const read = useCallback(() => {
    markRead(conversationId)
      .then(refreshUnread)
      .catch(() => {});
  }, [conversationId, refreshUnread]);

  // 1. Первая загрузка: участники и последние сообщения
  useEffect(() => {
    Promise.all([getMembers(conversationId), getMessages(conversationId)])
      .then(([loadedMembers, page]) => {
        setMembers(loadedMembers);
        setMessages(page.messages);
        setHasMore(page.hasMore);
        read();
      })
      .catch((e) => setError(getErrorMessage(e)));
  }, [conversationId, read]);

  // 2. Живые обновления: новые сообщения и «прочитано» у собеседников
  useEffect(() => {
    const channel = supabase
      .channel(`conversation-${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const message = payload.new as Message;
          // своё сообщение могло уже прийти — не дублируем
          setMessages((current) =>
            current && !current.some((m) => m.id === message.id)
              ? [...current, message]
              : current,
          );
          if (message.author_id !== profile?.id) read();
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "conversation_members",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const updated = payload.new as { user_id: string; last_read_at: string };
          setMembers((current) =>
            current.map((m) =>
              m.user_id === updated.user_id ? { ...m, last_read_at: updated.last_read_at } : m,
            ),
          );
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, profile?.id, read]);

  // Имена авторов по id — для подписей в общих чатах
  const names = useMemo(
    () => Object.fromEntries(members.map((m) => [m.user_id, m])),
    [members],
  );

  // До какого момента прочитали ВСЕ остальные — для «✓✓» в личном диалоге
  const othersReadAt = useMemo(() => {
    const others = members.filter((m) => m.user_id !== profile?.id);
    if (others.length === 0) return null;
    // сравниваем как время, а не как строки: Realtime и REST пишут даты по-разному
    return Math.min(...others.map((m) => new Date(m.last_read_at).getTime()));
  }, [members, profile?.id]);

  async function loadOlder() {
    if (!hasMore || loadingMore || !messages || messages.length === 0) return;
    setLoadingMore(true);
    try {
      const page = await getMessages(conversationId, messages[0].created_at);
      setMessages((current) => [...page.messages, ...(current ?? [])]);
      setHasMore(page.hasMore);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleAttach() {
    const picked = await pickFile();
    if (picked) setFile(picked);
  }

  async function handleSend() {
    if (!profile || (!text.trim() && !file)) return;
    setSending(true);
    setError("");
    try {
      await sendMessage(conversationId, profile.id, text, file);
      setText("");
      setFile(null);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setSending(false);
    }
  }

  // FlatList перевёрнут: новые сообщения внизу, прокрутка начинается снизу
  const data = messages ? [...messages].reverse() : [];

  function renderItem({ item, index }: { item: Message; index: number }) {
    const mine = item.author_id === profile?.id;
    const older = data[index + 1]; // предыдущее по времени
    const newDay = !older || !isSameDay(new Date(older.created_at), new Date(item.created_at));
    // подпись автора — в общих чатах, если предыдущее сообщение не от него же
    const showAuthor = !isDirect && !mine && (newDay || older?.author_id !== item.author_id);
    const author = names[item.author_id];
    const isRead =
      mine && othersReadAt !== null && othersReadAt >= new Date(item.created_at).getTime();

    return (
      <View>
        {newDay ? (
          <Text className="text-muted dark:text-muted-night text-xs text-center my-3">
            {formatChatDay(item.created_at)}
          </Text>
        ) : null}
        <View className={`flex-row gap-2 mb-1.5 ${mine ? "justify-end" : "justify-start"}`}>
          {!isDirect && !mine ? (
            <View style={{ width: 28 }}>
              {showAuthor ? (
                <Avatar name={author?.full_name ?? "?"} path={author?.avatar_path} size={28} />
              ) : null}
            </View>
          ) : null}
          <View
            className={`max-w-[78%] rounded-2xl px-3.5 py-2 gap-1 ${
              mine ? "bg-primary dark:bg-primary-night rounded-br-md" : "bg-card dark:bg-card-night rounded-bl-md"
            }`}
          >
            {showAuthor ? (
              <Text className="text-primary dark:text-primary-night text-xs font-bold">
                {author?.full_name ?? "Бывший участник"}
              </Text>
            ) : null}
            {item.file_path ? (
              <Pressable
                onPress={() => openFile(item.file_path!).catch((e) => setError(getErrorMessage(e)))}
                className={`flex-row items-center gap-2 rounded-xl px-2.5 py-2 ${
                  mine ? "bg-white/15" : "bg-bg dark:bg-bg-night"
                }`}
              >
                <Icon
                  name="document-attach-outline"
                  size={18}
                  className={mine ? "text-white" : "text-primary dark:text-primary-night"}
                />
                <Text
                  className={`flex-shrink font-semibold ${mine ? "text-white" : "text-ink dark:text-ink-night"}`}
                  numberOfLines={1}
                >
                  {item.file_name ?? "Файл"}
                </Text>
              </Pressable>
            ) : null}
            {item.body ? (
              <Text className={mine ? "text-white" : "text-ink dark:text-ink-night"}>{item.body}</Text>
            ) : null}
            <View className="flex-row items-center justify-end gap-1">
              <Text className={`text-[10px] ${mine ? "text-white/70" : "text-muted dark:text-muted-night"}`}>
                {formatTime(item.created_at)}
              </Text>
              {mine ? (
                <Icon
                  name={isRead ? "checkmark-done" : "checkmark"}
                  size={13}
                  className={isRead ? "text-accent" : "text-white/70"}
                />
              ) : null}
            </View>
          </View>
        </View>
      </View>
    );
  }

  const memberCount = members.length;

  return (
    // KeyboardAvoidingView из react-native-keyboard-controller: поднимает список и поле ввода
    // ровно на высоту клавиатуры — и на Android с edge-to-edge, и на iOS
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Шапка */}
      <View
        className="flex-row items-center gap-3 px-5 pb-3 bg-bg dark:bg-bg-night border-b border-line dark:border-line-night"
        style={{ paddingTop: insets.top + 8 }}
      >
        <BackButton />
        <View className="flex-1">
          <Text className="text-ink dark:text-ink-night text-lg font-extrabold" numberOfLines={1}>
            {title}
          </Text>
          {!isDirect && memberCount > 0 ? (
            <Text className="text-muted dark:text-muted-night text-xs">
              {memberCount} {plural(memberCount, ["участник", "участника", "участников"])}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Сообщения */}
      {messages === null ? (
        <View className="flex-1 items-center justify-center">
          {error ? <Text className="text-red-600 px-5">{error}</Text> : <ActivityIndicator />}
        </View>
      ) : data.length === 0 ? (
        // Пустой диалог — обычный блок, а не перевёрнутый список
        // (в перевёрнутом списке текст на телефоне отображался вверх ногами)
        <View className="flex-1 items-center justify-center">
          <Text className="text-muted dark:text-muted-night">Напишите первое сообщение</Text>
        </View>
      ) : (
        <FlatList
          inverted
          data={data}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerClassName="px-4 py-3"
          onEndReached={loadOlder}
          onEndReachedThreshold={0.3}
          ListFooterComponent={loadingMore ? <ActivityIndicator className="my-3" /> : undefined}
        />
      )}

      {/* Выбранный файл и ошибка */}
      {file ? (
        <View className="flex-row items-center gap-2 mx-4 mb-2 bg-primary-soft dark:bg-primary-soft-night rounded-xl px-3 py-2">
          <Icon name="document-attach-outline" size={16} className="text-primary-dark dark:text-primary-dark-night" />
          <Text className="flex-1 text-primary-dark dark:text-primary-dark-night font-semibold" numberOfLines={1}>
            {file.name}
          </Text>
          <Pressable onPress={() => setFile(null)} hitSlop={8}>
            <Icon name="close" size={16} className="text-primary-dark dark:text-primary-dark-night" />
          </Pressable>
        </View>
      ) : null}
      {error && messages !== null ? (
        <Text className="text-red-600 text-xs mx-5 mb-1">{error}</Text>
      ) : null}

      {/* Поле ввода */}
      <View
        className="flex-row items-end gap-2 px-4 pt-2 bg-card dark:bg-card-night border-t border-line dark:border-line-night"
        style={{ paddingBottom: insets.bottom + 8 }}
      >
        <Pressable
          onPress={handleAttach}
          className="w-11 h-11 rounded-2xl bg-bg dark:bg-bg-night items-center justify-center"
        >
          <Icon name="attach" size={22} className="text-muted dark:text-muted-night" />
        </Pressable>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Сообщение"
          placeholderTextColor={colors.placeholder}
          multiline
          maxLength={4000}
          className="flex-1 bg-bg dark:bg-bg-night rounded-2xl px-4 py-3 text-ink dark:text-ink-night max-h-32"
        />
        <Pressable
          onPress={handleSend}
          disabled={sending || (!text.trim() && !file)}
          className={`w-11 h-11 rounded-2xl items-center justify-center ${
            text.trim() || file ? "bg-primary dark:bg-primary-night" : "bg-line dark:bg-line-night"
          }`}
        >
          {sending ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Icon name="arrow-up" size={20} className="text-white" />
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
