import { tabIcon } from "@/components/TabIcon";
import { useTabOptions } from "@/lib/useTabOptions";
import { Tabs } from "expo-router";

// У администратора нет вкладки «Чат»: чужие переписки он не читает,
// а для сообщений всем у него есть объявления
export default function AdminLayout() {
  const options = useTabOptions();

  return (
    <Tabs screenOptions={options}>
      <Tabs.Screen name="index" options={{ title: "Пользователи", tabBarIcon: tabIcon("people-outline") }} />
      <Tabs.Screen name="groups" options={{ title: "Группы", tabBarIcon: tabIcon("school-outline") }} />
      <Tabs.Screen name="courses" options={{ title: "Дисциплины", tabBarIcon: tabIcon("book-outline") }} />
      <Tabs.Screen name="schedule" options={{ title: "Расписание", tabBarIcon: tabIcon("calendar-outline") }} />
      <Tabs.Screen name="news" options={{ title: "Новости", tabBarIcon: tabIcon("megaphone-outline") }} />
    </Tabs>
  );
}
