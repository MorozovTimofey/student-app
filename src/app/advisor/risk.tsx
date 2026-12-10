import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { StudentSummaryRow } from "@/components/StudentSummaryRow";
import { getGroupSummary, getMyGroups } from "@/lib/api/advisor";
import { useAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import { ATTENDANCE_THRESHOLD } from "@/lib/risk";
import { GroupSummaryRow } from "@/types";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Text } from "react-native";

type RiskRow = GroupSummaryRow & { group_name: string };

// «Внимание»: студенты в группе риска из всех групп куратора
export default function AdvisorRisk() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<RiskRow[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    if (!profile) return;
    setError("");
    return getMyGroups(profile.id)
      .then((groups) =>
        // Сводки всех групп параллельно, к каждой строке — название группы
        Promise.all(
          groups.map((group) =>
            getGroupSummary(group.id).then((summary) =>
              summary.map((row) => ({ ...row, group_name: group.name })),
            ),
          ),
        ),
      )
      .then((perGroup) => setRows(perGroup.flat().filter((row) => row.at_risk)))
      .catch((e) => setError(getErrorMessage(e)));
  }, [profile]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen onRefresh={load}>
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Внимание</Text>
      <Text className="text-muted dark:text-muted-night -mt-2">
        Посещаемость ниже {ATTENDANCE_THRESHOLD}% или просроченные задания
      </Text>

      {error ? (
        <ErrorState text={error} onRetry={load} />
      ) : rows === null ? (
        <ActivityIndicator />
      ) : rows.length === 0 ? (
        <EmptyState title="Всё в порядке" text="Сейчас никто из студентов не в группе риска" />
      ) : (
        <Card className="py-1">
          {rows.map((row, index) => (
            <StudentSummaryRow
              key={row.student_id}
              row={row}
              first={index === 0}
              subtitle={row.group_name}
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}
