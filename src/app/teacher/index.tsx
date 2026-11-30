import { Screen } from "@/components/Screen";
import { WeekSchedule } from "@/components/WeekSchedule";
import { Text } from "react-native";

export default function TeacherHome() {
  return (
    <Screen>
      <Text className="text-ink text-2xl font-extrabold">Мои пары</Text>
      <WeekSchedule />
    </Screen>
  );
}
