import { SkeletonList } from "@/components/Skeleton";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Pill } from "@/components/Pill";
import { Screen } from "@/components/Screen";
import { getGroupList } from "@/lib/api/groups";
import { getErrorMessage } from "@/lib/errors";
import { plural } from "@/lib/format";
import { GroupRow } from "@/types";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";

export default function AdminGroups() {
  const [groups, setGroups] = useState<GroupRow[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    return getGroupList()
      .then(setGroups)
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen onRefresh={load}>
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Группы</Text>

      <Button title="Новая группа" onPress={() => router.push("/groups/new")} />

      {error ? (
        <ErrorState text={error} onRetry={load} />
      ) : groups === null ? (
        <SkeletonList />
      ) : groups.length === 0 ? (
        <EmptyState title="Групп пока нет" text="Создайте первую группу" />
      ) : (
        <Card className="py-1">
          {groups.map((group, index) => {
            const count = group.students[0]?.count ?? 0;
            return (
              <Pressable
                key={group.id}
                onPress={() =>
                  router.push({
                    pathname: "/groups/[id]",
                    params: { id: String(group.id) },
                  })
                }
                className={`flex-row items-center py-3 gap-3 ${
                  index > 0 ? "border-t border-line dark:border-line-night" : ""
                }`}
              >
                <View className="flex-1 gap-1">
                  <Text className="text-ink dark:text-ink-night font-bold">{group.name}</Text>
                  {group.advisor ? (
                    <Text className="text-muted dark:text-muted-night text-xs" numberOfLines={1}>
                      Куратор: {group.advisor.full_name}
                    </Text>
                  ) : (
                    <Text className="text-orange-700 text-xs">Куратор не назначен</Text>
                  )}
                </View>
                <Pill
                  label={`${count} ${plural(count, ["студент", "студента", "студентов"])}`}
                  tone="primary"
                />
                <Icon name="chevron-forward" size={18} className="text-muted dark:text-muted-night" />
              </Pressable>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}
