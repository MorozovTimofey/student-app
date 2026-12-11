import { Chip } from "@/components/Chip";
import { ScheduleCalendar } from "@/components/ScheduleCalendar";
import { Screen } from "@/components/Screen";
import { getGroups } from "@/lib/api/admin";
import { getGroupLessons } from "@/lib/api/lessons";
import { Group } from "@/types";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, Text } from "react-native";

// Календарь администратора: расписание любой группы или всего университета
export default function AdminSchedule() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupId, setGroupId] = useState<number | null>(null);

  useEffect(() => {
    getGroups()
      .then(setGroups)
      .catch(() => setGroups([]));
  }, []);

  // новая функция загрузки при смене группы — календарь перезагрузит пары
  const load = useCallback((from: Date, to: Date) => getGroupLessons(groupId, from, to), [groupId]);

  return (
    <Screen>
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Расписание</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
        <Chip label="Все группы" selected={groupId === null} onPress={() => setGroupId(null)} />
        {groups.map((g) => (
          <Chip key={g.id} label={g.name} selected={g.id === groupId} onPress={() => setGroupId(g.id)} />
        ))}
      </ScrollView>

      <ScheduleCalendar load={load} pressable={false} />
    </Screen>
  );
}
