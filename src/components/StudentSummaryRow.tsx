import { Icon } from "@/components/Icon";
import { Pill } from "@/components/Pill";
import { ProgressBar } from "@/components/ProgressBar";
import { ATTENDANCE_THRESHOLD, getRiskReasons } from "@/lib/risk";
import { GroupSummaryRow } from "@/types";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

type StudentSummaryRowProps = {
  row: GroupSummaryRow;
  first: boolean; // первая строка — без линии сверху
  subtitle?: string; // например, название группы на вкладке «Внимание»
};

// Строка студента в сводке эдвайзера. Нажатие — карточка студента
export function StudentSummaryRow({ row, first, subtitle }: StudentSummaryRowProps) {
  const reasons = getRiskReasons(row);
  const lowAttendance =
    row.attendance_pct !== null && row.attendance_pct < ATTENDANCE_THRESHOLD;

  return (
    <Pressable
      onPress={() =>
        router.push({ pathname: "/students/[id]", params: { id: row.student_id } })
      }
      className={`py-3 gap-2 ${first ? "" : "border-t border-line dark:border-line-night"}`}
    >
      <View className="flex-row items-center gap-3">
        <View className="flex-1">
          <Text className="text-ink dark:text-ink-night font-bold" numberOfLines={1}>
            {row.full_name}
          </Text>
          {subtitle ? <Text className="text-muted dark:text-muted-night text-xs">{subtitle}</Text> : null}
        </View>
        {row.at_risk ? <Pill label="Риск" tone="danger" /> : null}
        <Icon name="chevron-forward" size={18} className="text-muted dark:text-muted-night" />
      </View>

      <View className="flex-row items-center gap-3">
        <View className="flex-1">
          <ProgressBar percent={row.attendance_pct ?? 0} warning={lowAttendance} />
        </View>
        <Text className="text-ink dark:text-ink-night text-xs font-semibold w-24 text-right">
          {row.attendance_pct !== null ? `${row.attendance_pct}% пар` : "пар не было"}
        </Text>
      </View>

      <Text className="text-muted dark:text-muted-night text-xs">
        Средний балл: {row.avg_score_pct !== null ? `${row.avg_score_pct}%` : "нет оценок"}
        {reasons.length > 0 ? ` · ${reasons.join(", ")}` : ""}
      </Text>
    </Pressable>
  );
}
