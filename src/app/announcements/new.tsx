import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { Screen } from "@/components/Screen";
import { getCourseList } from "@/lib/api/adminCourses";
import { getGroups } from "@/lib/api/admin";
import { getMyGroups } from "@/lib/api/advisor";
import { createAnnouncement, getAnnouncement, updateAnnouncement } from "@/lib/api/announcements";
import { getTeacherCourses } from "@/lib/api/courses";
import { useAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import { Announcement } from "@/types";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, TextInput, View } from "react-native";

// Кому можно отправить: «Всем», группа или дисциплина
type Target = { scope: Announcement["scope"]; id: number | null; label: string };

export default function NewAnnouncementScreen() {
  const { profile } = useAuth();
  // Открыли со страницы дисциплины — она выбрана заранее
  // Открыли из объявления (карандаш) — режим изменения
  const { courseId, id } = useLocalSearchParams<{ courseId?: string; id?: string }>();
  const editId = id ? Number(id) : null;
  const [targets, setTargets] = useState<Target[] | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Режим изменения: подставляем заголовок и текст, адресат не меняется
  useEffect(() => {
    if (editId === null) return;
    getAnnouncement(editId)
      .then((a) => {
        setTitle(a.title);
        setBody(a.body);
      })
      .catch((e) => setError(getErrorMessage(e)));
  }, [editId]);

  // Список адресатов зависит от роли. Сервер всё равно проверит право ещё раз
  useEffect(() => {
    if (!profile || editId !== null) return;
    async function loadTargets(): Promise<Target[]> {
      if (profile!.role === "teacher") {
        const courses = await getTeacherCourses(profile!.id);
        return courses.map((c) => ({ scope: "course", id: c.id, label: c.title }));
      }
      if (profile!.role === "advisor") {
        const groups = await getMyGroups(profile!.id);
        return groups.map((g) => ({ scope: "group", id: g.id, label: `Группа ${g.name}` }));
      }
      const [groups, courses] = await Promise.all([getGroups(), getCourseList()]);
      return [
        { scope: "all", id: null, label: "Всем" },
        ...groups.map((g) => ({ scope: "group" as const, id: g.id, label: `Группа ${g.name}` })),
        ...courses.map((c) => ({ scope: "course" as const, id: c.id, label: c.title })),
      ];
    }
    loadTargets()
      .then((loaded) => {
        setTargets(loaded);
        const preset = courseId
          ? loaded.find((t) => t.scope === "course" && t.id === Number(courseId))
          : undefined;
        setTarget(preset ?? loaded[0] ?? null);
      })
      .catch((e) => setError(getErrorMessage(e)));
  }, [profile, courseId, editId]);

  async function handlePublish() {
    if (editId !== null) {
      if (!title.trim()) return setError("Введите заголовок");
      setBusy(true);
      try {
        await updateAnnouncement(editId, title.trim(), body.trim());
        router.back();
      } catch (e) {
        setError(getErrorMessage(e));
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!target) {
      setError("Выберите, кому отправить");
      return;
    }
    if (!title.trim()) {
      setError("Введите заголовок");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await createAnnouncement(target.scope, target.id, title.trim(), body.trim());
      router.back();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <BackButton />
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">
        {editId === null ? "Новое объявление" : "Изменить объявление"}
      </Text>

      {editId !== null ? (
        <Text className="text-muted dark:text-muted-night -mt-2">
          Адресат остаётся прежним — меняются заголовок и текст
        </Text>
      ) : (
      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Кому</Text>
        {targets === null ? (
          <ActivityIndicator />
        ) : targets.length === 0 ? (
          <Text className="text-muted dark:text-muted-night">Нет групп или дисциплин, которым можно написать</Text>
        ) : (
          <View className="flex-row flex-wrap gap-2">
            {targets.map((item) => (
              <Chip
                key={`${item.scope}-${item.id}`}
                label={item.label}
                selected={target?.scope === item.scope && target?.id === item.id}
                onPress={() => setTarget(item)}
              />
            ))}
          </View>
        )}
      </View>
      )}

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Заголовок</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Например: Перенос пары в пятницу"
          placeholderTextColor="#8C899E"
          className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night"
        />
      </View>

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Текст</Text>
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder="Подробности"
          placeholderTextColor="#8C899E"
          multiline
          textAlignVertical="top"
          className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night min-h-32"
        />
      </View>

      {error ? <Text className="text-red-600">{error}</Text> : null}

      <Button
        title={editId === null ? "Опубликовать" : "Сохранить"}
        onPress={handlePublish}
        loading={busy}
      />
    </Screen>
  );
}
