import { AnnouncementsFeed } from "@/components/AnnouncementsFeed";
import { HomeHeader } from "@/components/HomeHeader";
import { ScheduleCalendar } from "@/components/ScheduleCalendar";
import { Screen } from "@/components/Screen";
import { getLessons } from "@/lib/api/lessons";
import { Text } from "react-native";

export default function TeacherHome() {
  return (
    <Screen>
      <HomeHeader title="Главная" />
      <AnnouncementsFeed />
      <Text className="text-ink dark:text-ink-night text-lg font-extrabold">Мои пары</Text>
      <ScheduleCalendar load={getLessons} />
    </Screen>
  );
}
