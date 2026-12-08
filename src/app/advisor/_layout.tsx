import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";

export default function AdvisorLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#4B3BF0",
        tabBarInactiveTintColor: "#5E5B72",
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Моя группа",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" color={color as string} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="risk"
        options={{
          title: "Внимание",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="alert-circle-outline" color={color as string} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Профиль",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" color={color as string} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
