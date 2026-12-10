import { ScheduleCalendar } from "@/components/ScheduleCalendar";
import { Screen } from "@/components/Screen";
import { getLessons } from "@/lib/api/lessons";
import { Text } from "react-native";

export default function Schedule() {
  return (
    <Screen>
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Расписание</Text>
      <ScheduleCalendar load={getLessons} />
    </Screen>
  );
}
