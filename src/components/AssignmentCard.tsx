import { Card } from "@/components/Card";
import { Pill } from "@/components/Pill";
import { formatDue, getDueStatus } from "@/lib/format";
import { AssignmentWithCourse } from "@/types";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

type AssignmentCardProps = {
  assignment: AssignmentWithCourse;
};

export function AssignmentCard({ assignment }: AssignmentCardProps) {
  const status = getDueStatus(assignment.due_at);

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
            className="text-muted text-xs font-semibold flex-1"
            numberOfLines={1}
          >
            {assignment.courses?.title}
          </Text>
          <Pill label={status.label} tone={status.tone} />
        </View>
        <Text className="text-ink text-lg font-bold">{assignment.title}</Text>
        <Text className="text-muted">
          Срок до {formatDue(assignment.due_at)}
        </Text>
      </Card>
    </Pressable>
  );
}
