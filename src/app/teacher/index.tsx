import { AnnouncementsFeed } from "@/components/AnnouncementsFeed";
import { HomeHeader } from "@/components/HomeHeader";
import { Screen } from "@/components/Screen";
import { WeekSchedule } from "@/components/WeekSchedule";
import { Text } from "react-native";

export default function TeacherHome() {
  return (
    <Screen>
      <HomeHeader title="Главная" />
      <AnnouncementsFeed />
      <Text className="text-ink text-lg font-extrabold">Мои пары</Text>
      <WeekSchedule />
    </Screen>
  );
}
