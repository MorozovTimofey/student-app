import { Screen } from "@/components/Screen";
import { WeekSchedule } from "@/components/WeekSchedule";
import { Text } from "react-native";

export default function Schedule() {
  return (
    <Screen>
      <Text className="text-ink text-2xl font-extrabold">Расписание</Text>
      <WeekSchedule />
    </Screen>
  );
}
