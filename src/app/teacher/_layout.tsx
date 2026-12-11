import { tabIcon } from "@/components/TabIcon";
import { useUnread } from "@/lib/unread";
import { useTabOptions } from "@/lib/useTabOptions";
import { Tabs } from "expo-router";

export default function TeacherLayout() {
  const options = useTabOptions();
  const { total } = useUnread();

  return (
    <Tabs screenOptions={options}>
      <Tabs.Screen name="index" options={{ title: "Главная", tabBarIcon: tabIcon("home-outline") }} />
      <Tabs.Screen name="courses" options={{ title: "Курсы", tabBarIcon: tabIcon("book-outline") }} />
      <Tabs.Screen name="journal" options={{ title: "Журнал", tabBarIcon: tabIcon("grid-outline") }} />
      <Tabs.Screen name="news" options={{ title: "Новости", tabBarIcon: tabIcon("megaphone-outline") }} />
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
