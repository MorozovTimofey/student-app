import { Card } from "@/components/Card";
import { Pill } from "@/components/Pill";
import { formatDue, getStudentAssignmentStatus, getTeacherAssignmentStatus } from "@/lib/format";
import { AssignmentStats, AssignmentWithCourse, MySubmissionBrief } from "@/types";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

type AssignmentCardProps = {
  assignment: AssignmentWithCourse;
  // Для студента — его сдача: от неё зависит статус («Сдано», оценка, «Не сдано»).
  // Преподавателю — не «Просрочено», а сколько сдали и сколько ждут проверки
  submission?: MySubmissionBrief;
  forStudent?: boolean;
  stats?: AssignmentStats; // преподавателю: сколько сдали и проверено
  showCourse?: boolean; // на странице дисциплины название курса лишнее
};

export function AssignmentCard({
  assignment,
  submission,
  forStudent = false,
  stats,
  showCourse = true,
}: AssignmentCardProps) {
  const status = forStudent
    ? getStudentAssignmentStatus(assignment, submission)
    : getTeacherAssignmentStatus(assignment, stats);

  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/assignment/[id]",
          params: { id: String(assignment.id) },
        })
      }
    >
      <Card className="gap-2">
        <View className="flex-row justify-between items-center gap-2">
          <Text
            className="text-muted dark:text-muted-night text-xs font-semibold flex-1"
            numberOfLines={1}
          >
            {showCourse ? assignment.courses?.title : `${assignment.max_score} баллов`}
          </Text>
          <Pill label={status.label} tone={status.tone} />
        </View>
        <Text className="text-ink dark:text-ink-night text-lg font-bold">{assignment.title}</Text>
        <Text className="text-muted dark:text-muted-night">Срок до {formatDue(assignment.due_at)}</Text>
      </Card>
    </Pressable>
  );
}
