import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";

export default function AdminLayout() {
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
          title: "Пользователи",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" color={color as string} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="groups"
        options={{
          title: "Группы",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="school-outline" color={color as string} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="courses"
        options={{
          title: "Дисциплины",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="book-outline" color={color as string} size={size} />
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
