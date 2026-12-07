import { AuthProvider, useAuth } from "@/lib/auth";
import { Stack } from "expo-router";
import "../../global.css";

function RootNavigator() {
  const { session, profile } = useAuth();

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" />
      </Stack.Protected>

      <Stack.Protected guard={profile?.role === "student"}>
        <Stack.Screen name="student" />
        <Stack.Screen name="attendance/scan" />
        <Stack.Screen name="attendance/success" />
        <Stack.Screen name="attendance/code" />
      </Stack.Protected>

      <Stack.Protected guard={profile?.role === "teacher"}>
        <Stack.Screen name="teacher" />
        <Stack.Screen name="attendance/[id]" />
        <Stack.Screen name="assignment/new" />
        <Stack.Screen name="assignment/grade" />
      </Stack.Protected>
      <Stack.Protected guard={profile?.role === "advisor"}>
        <Stack.Screen name="advisor" />
      </Stack.Protected>

      <Stack.Protected guard={profile?.role === "admin"}>
        <Stack.Screen name="admin" />
        <Stack.Screen name="users/new" />
        <Stack.Screen name="users/[id]" />
        <Stack.Screen name="groups/new" />
        <Stack.Screen name="groups/[id]" />
      </Stack.Protected>

      <Stack.Protected guard={!!session}>
        <Stack.Screen name="lesson/[id]" />
        <Stack.Screen name="assignment/[id]" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}
