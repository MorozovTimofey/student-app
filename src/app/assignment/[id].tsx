import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Pill } from "@/components/Pill";
import { Screen } from "@/components/Screen";
import { getAssignment } from "@/lib/api/assignments";
import { useAuth } from "@/lib/auth";
import { formatDue, getDueStatus } from "@/lib/format";
import { AssignmentWithCourse } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

export default function AssignmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const [assignment, setAssignment] = useState<AssignmentWithCourse | null>(
    null,
  );

  useEffect(() => {
    getAssignment(Number(id))
      .then(setAssignment)
      .catch((e) => console.log("Ошибка:", e.message));
  }, [id]);

  if (!assignment) {
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  }

  const status = getDueStatus(assignment.due_at);
  return (
    <Screen>
      <Pressable
        onPress={() => router.back()}
        className="w-11 h-11 rounded-2xl bg-white items-center justify-center self-start"
      >
        <Ionicons name="chevron-back" size={22} color="#15132B" />
      </Pressable>

      <Pill label={status.label} tone={status.tone} />
      <Text className="text-ink text-3xl font-extrabold">
        {assignment.title}
      </Text>
      <Card className="py-1">
        <View className="flex-row justify-between py-3 gap-4">
          <Text className="text-muted">Дисциплина</Text>
          <Text className="text-ink font-semibold flex-1 text-right">
            {assignment.courses?.title}
          </Text>
        </View>

        <View className="flex-row justify-between py-3 border-t border-line">
          <Text className="text-muted">Срок</Text>
          <Text className="text-ink font-semibold">
            {formatDue(assignment.due_at)}
          </Text>
        </View>

        <View className="flex-row justify-between py-3 border-t border-line">
          <Text className="text-muted">Макс. балл</Text>
          <Text className="text-ink font-semibold">{assignment.max_score}</Text>
        </View>
      </Card>

      {assignment.description ? (
        <Card className="gap-2">
          <Text className="text-muted font-semibold">Описание</Text>
          <Text className="text-ink">{assignment.description}</Text>
        </Card>
      ) : null}

      {profile?.role === "student" ? (
        <Button title="Сдать работу" disabled onPress={() => {}} />
      ) : null}
    </Screen>
  );
}
