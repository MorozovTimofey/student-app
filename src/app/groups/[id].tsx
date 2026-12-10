import { Icon } from "@/components/Icon";
import { AdvisorPicker } from "@/components/AdvisorPicker";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import {
  deleteGroup,
  getAdvisors,
  getAllStudents,
  getGroupDetails,
  setStudentGroup,
  updateGroup,
} from "@/lib/api/groups";
import { getErrorMessage } from "@/lib/errors";
import { plural } from "@/lib/format";
import { GroupRow, StudentRow } from "@/types";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const groupId = Number(id);

  const [group, setGroup] = useState<GroupRow | null>(null);
  const [advisors, setAdvisors] = useState<{ id: string; full_name: string }[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);

  // Форма «название + куратор»
  const [name, setName] = useState("");
  const [advisorId, setAdvisorId] = useState<string | null>(null);

  const [adding, setAdding] = useState(false); // открыт ли поиск студентов
  const [search, setSearch] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    Promise.all([getGroupDetails(groupId), getAdvisors(), getAllStudents()])
      .then(([loadedGroup, loadedAdvisors, loadedStudents]) => {
        setGroup(loadedGroup);
        setAdvisors(loadedAdvisors);
        setStudents(loadedStudents);
        setName(loadedGroup.name);
        setAdvisorId(loadedGroup.advisor_id);
      })
      .catch((e) => setError(getErrorMessage(e)));
  }, [groupId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!group) {
    return (
      <Screen>
        {error ? <Text className="text-red-600">{error}</Text> : <ActivityIndicator />}
      </Screen>
    );
  }

  // Состав и кандидаты вычисляются из общего списка студентов
  const members = students.filter((s) => s.group_id === groupId);
  const query = search.trim().toLowerCase();
  const candidates = students.filter(
    (s) =>
      s.group_id !== groupId &&
      (query === "" ||
        s.full_name.toLowerCase().includes(query) ||
        (s.email ?? "").toLowerCase().includes(query)),
  );

  const changed = name.trim() !== group.name || advisorId !== group.advisor_id;

  async function handleSave() {
    if (!name.trim()) {
      setError("Введите название группы");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await updateGroup(groupId, name.trim(), advisorId);
      load();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function handleMove(studentId: string, targetGroupId: number | null) {
    setError("");
    try {
      await setStudentGroup(studentId, targetGroupId);
      load();
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }

  async function handleDelete() {
    try {
      await deleteGroup(groupId);
      router.back();
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }

  return (
    <Screen>
      <Pressable
        onPress={() => router.back()}
        className="w-11 h-11 rounded-2xl bg-card dark:bg-card-night items-center justify-center self-start"
      >
        <Icon name="chevron-back" size={22} className="text-ink dark:text-ink-night" />
      </Pressable>

      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">{group.name}</Text>

      {/* Название и куратор */}
      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Название</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          autoCapitalize="characters"
          className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night"
        />
      </View>

      <AdvisorPicker advisors={advisors} value={advisorId} onChange={setAdvisorId} />

      <Button title="Сохранить" onPress={handleSave} loading={saving} disabled={!changed} />

      {error ? <Text className="text-red-600">{error}</Text> : null}

      {/* Состав группы */}
      <View className="flex-row justify-between items-center mt-2">
        <Text className="text-ink dark:text-ink-night text-xl font-extrabold">Студенты</Text>
        <Text className="text-ink dark:text-ink-night text-xl font-extrabold">
          {members.length} {plural(members.length, ["студент", "студента", "студентов"])}
        </Text>
      </View>

      {members.length === 0 ? (
        <Card>
          <Text className="text-muted dark:text-muted-night text-center">В группе пока нет студентов</Text>
        </Card>
      ) : (
        <Card className="py-1">
          {members.map((student, index) => (
            <View
              key={student.id}
              className={`flex-row items-center py-3 gap-3 ${
                index > 0 ? "border-t border-line dark:border-line-night" : ""
              }`}
            >
              <Pressable
                className="flex-1"
                onPress={() =>
                  router.push({ pathname: "/students/[id]", params: { id: student.id } })
                }
              >
                <Text className="text-ink dark:text-ink-night font-semibold" numberOfLines={1}>
                  {student.full_name}
                </Text>
                <Text className="text-muted dark:text-muted-night text-xs" numberOfLines={1}>
                  {student.email}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => handleMove(student.id, null)}
                hitSlop={8}
                className="w-8 h-8 rounded-full bg-bg dark:bg-bg-night items-center justify-center"
              >
                <Icon name="close" size={16} className="text-muted dark:text-muted-night" />
              </Pressable>
            </View>
          ))}
        </Card>
      )}

      {/* Добавление студентов */}
      {adding ? (
        <Card className="gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-ink dark:text-ink-night font-bold">Добавить студентов</Text>
            <Pressable onPress={() => setAdding(false)} hitSlop={8}>
              <Icon name="close" size={20} className="text-muted dark:text-muted-night" />
            </Pressable>
          </View>

          <View className="flex-row items-center bg-bg dark:bg-bg-night rounded-2xl px-4 gap-3">
            <Icon name="search-outline" size={18} className="text-muted dark:text-muted-night" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Имя или почта"
              placeholderTextColor="#8C899E"
              autoCapitalize="none"
              className="flex-1 py-3 text-ink dark:text-ink-night"
            />
          </View>

          {candidates.length === 0 ? (
            <Text className="text-muted dark:text-muted-night text-center py-2">Никого не найдено</Text>
          ) : (
            candidates.map((student) => (
              <View key={student.id} className="flex-row items-center gap-3">
                <View className="flex-1">
                  <Text className="text-ink dark:text-ink-night font-semibold" numberOfLines={1}>
                    {student.full_name}
                  </Text>
                  <Text className="text-muted dark:text-muted-night text-xs" numberOfLines={1}>
                    {student.groups
                      ? `Сейчас в группе ${student.groups.name}`
                      : "Без группы"}
                  </Text>
                </View>
                <Pressable
                  onPress={() => handleMove(student.id, groupId)}
                  className="rounded-full px-3 py-1 bg-primary-soft dark:bg-primary-soft-night"
                >
                  <Text className="text-primary-dark dark:text-primary-dark-night text-xs font-bold">
                    {student.groups ? "Перевести" : "Добавить"}
                  </Text>
                </Pressable>
              </View>
            ))
          )}
        </Card>
      ) : (
        <Button
          title="Добавить студентов"
          variant="secondary"
          onPress={() => setAdding(true)}
        />
      )}

      {/* Удаление группы — с подтверждением в два шага */}
      {confirmDelete ? (
        <Card className="gap-3">
          <Text className="text-ink dark:text-ink-night">
            Удалить группу {group.name}? Студенты останутся в системе, но без группы.
          </Text>
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Button title="Удалить" variant="danger" onPress={handleDelete} />
            </View>
            <View className="flex-1">
              <Button
                title="Отмена"
                variant="secondary"
                onPress={() => setConfirmDelete(false)}
              />
            </View>
          </View>
        </Card>
      ) : (
        <Button
          title="Удалить группу"
          variant="danger"
          onPress={() => setConfirmDelete(true)}
          className="mt-4"
        />
      )}
    </Screen>
  );
}
