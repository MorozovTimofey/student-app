import { tabIcon } from "@/components/TabIcon";
import { useUnread } from "@/lib/unread";
import { useTabOptions } from "@/lib/useTabOptions";
import { Tabs } from "expo-router";

export default function AdvisorLayout() {
  const options = useTabOptions();
  const { total } = useUnread();

  return (
    <Tabs screenOptions={options}>
      <Tabs.Screen name="index" options={{ title: "Моя группа", tabBarIcon: tabIcon("people-outline") }} />
      <Tabs.Screen name="risk" options={{ title: "Внимание", tabBarIcon: tabIcon("alert-circle-outline") }} />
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
