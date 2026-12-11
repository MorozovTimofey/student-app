import { SkeletonList } from "@/components/Skeleton";
import { AnnouncementsFeed } from "@/components/AnnouncementsFeed";
import { HomeHeader } from "@/components/HomeHeader";
import { Card } from "@/components/Card";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { StatTile } from "@/components/StatTile";
import { StudentSummaryRow } from "@/components/StudentSummaryRow";
import { getGroupSummary, getMyGroups } from "@/lib/api/advisor";
import { useAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import { plural } from "@/lib/format";
import { ATTENDANCE_THRESHOLD, average } from "@/lib/risk";
import { Group, GroupSummaryRow } from "@/types";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";

export default function AdvisorHome() {
  const { profile } = useAuth();

  const [groups, setGroups] = useState<Group[] | null>(null);
  const [groupId, setGroupId] = useState<number | null>(null);
  const [rows, setRows] = useState<GroupSummaryRow[] | null>(null);
  const [error, setError] = useState("");

  // 1. Мои группы. Выбранной становится первая (или остаётся прежняя)
  const loadGroups = useCallback(() => {
    if (!profile) return;
    setError("");
    getMyGroups(profile.id)
      .then((loaded) => {
        setGroups(loaded);
        setGroupId((current) =>
          current !== null && loaded.some((g) => g.id === current)
            ? current
            : (loaded[0]?.id ?? null),
        );
      })
      .catch((e) => setError(getErrorMessage(e)));
  }, [profile]);

  // 2. Сводка по выбранной группе
  const loadSummary = useCallback(() => {
    if (groupId === null) return;
    return getGroupSummary(groupId)
      .then(setRows)
      .catch((e) => setError(getErrorMessage(e)));
  }, [groupId]);

  useFocusEffect(
    useCallback(() => {
      loadGroups();
    }, [loadGroups]),
  );

  useFocusEffect(
    useCallback(() => {
      loadSummary();
    }, [loadSummary]),
  );

  const groupName = groups?.find((g) => g.id === groupId)?.name ?? "";
  const avgAttendance = rows ? average(rows.map((r) => r.attendance_pct)) : null;
  const avgScore = rows ? average(rows.map((r) => r.avg_score_pct)) : null;
  const riskCount = rows ? rows.filter((r) => r.at_risk).length : 0;
  // Сначала студенты в группе риска, внутри — по алфавиту (так их вернул сервер)
  const sorted = rows ? [...rows].sort((a, b) => Number(b.at_risk) - Number(a.at_risk)) : [];

  function renderBody() {
    if (error) {
      return (
        <ErrorState
          text={error}
          onRetry={() => {
            loadGroups();
            loadSummary();
          }}
        />
      );
    }
    if (groups === null) return <SkeletonList />;
    if (groups.length === 0) {
      return (
        <EmptyState
          title="Вы пока не куратор"
          text="Администратор назначит вас куратором группы — и здесь появится сводка"
        />
      );
    }
    if (rows === null) return <SkeletonList />;
    if (rows.length === 0) {
      return <EmptyState title="В группе пока нет студентов" />;
    }

    return (
      <>
        <View className="flex-row gap-3">
          <StatTile
            value={avgAttendance !== null ? `${avgAttendance}%` : "—"}
            label="посещаемость"
            tone={
              avgAttendance !== null && avgAttendance < ATTENDANCE_THRESHOLD
                ? "warning"
                : "default"
            }
          />
          <StatTile value={avgScore !== null ? `${avgScore}%` : "—"} label="средний балл" />
          <StatTile
            value={String(riskCount)}
            label="в группе риска"
            tone={riskCount > 0 ? "warning" : "default"}
          />
        </View>

        <Text className="text-ink dark:text-ink-night text-xl font-extrabold mt-2">
          {rows.length} {plural(rows.length, ["студент", "студента", "студентов"])}
        </Text>

        <Card className="py-1">
          {sorted.map((row, index) => (
            <StudentSummaryRow key={row.student_id} row={row} first={index === 0} />
          ))}
        </Card>
      </>
    );
  }

  return (
    <Screen onRefresh={loadSummary}>
      <HomeHeader title={groupName ? `Группа ${groupName}` : "Моя группа"} />

      {/* Переключатель групп — только если групп несколько */}
      {groups && groups.length > 1 ? (
        <View className="flex-row flex-wrap gap-2">
          {groups.map((group) => (
            <Chip
              key={group.id}
              label={group.name}
              selected={group.id === groupId}
              onPress={() => {
                setRows(null);
                setGroupId(group.id);
              }}
            />
          ))}
        </View>
      ) : null}

      {renderBody()}

      <AnnouncementsFeed />
    </Screen>
  );
}
