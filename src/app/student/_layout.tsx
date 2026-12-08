import { tabIcon } from "@/components/TabIcon";
import { useUnread } from "@/lib/unread";
import { useTabOptions } from "@/lib/useTabOptions";
import { Tabs } from "expo-router";

export default function StudentLayout() {
  const options = useTabOptions();
  const { total } = useUnread();

  return (
    <Tabs screenOptions={options}>
      <Tabs.Screen name="index" options={{ title: "Главная", tabBarIcon: tabIcon("home-outline") }} />
      <Tabs.Screen name="schedule" options={{ title: "Расписание", tabBarIcon: tabIcon("calendar-outline") }} />
      <Tabs.Screen name="assignments" options={{ title: "Задания", tabBarIcon: tabIcon("clipboard-outline") }} />
      <Tabs.Screen name="grades" options={{ title: "Оценки", tabBarIcon: tabIcon("bar-chart-outline") }} />
      <Tabs.Screen
        name="chat"
        options={{
          title: "Чат",
          tabBarIcon: tabIcon("chatbubbles-outline"),
          tabBarBadge: total > 0 ? total : undefined,
        }}
      />
    </Tabs>
  );
}
