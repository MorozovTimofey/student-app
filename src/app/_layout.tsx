import { AuthProvider, useAuth } from "@/lib/auth";
import { Stack } from "expo-router";
import "../../global.css";

// Какие экраны открыты какой роли.
// Экран, не попавший ни в одну открытую группу, для пользователя просто не существует:
// переход на него вернёт на главную. Это защита интерфейса, а настоящая защита данных —
// правила RLS и проверки в SQL-функциях на сервере.
function RootNavigator() {
  const { session, profile } = useAuth();
  const role = profile?.role;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" />
      </Stack.Protected>

      {/* Студент */}
      <Stack.Protected guard={role === "student"}>
        <Stack.Screen name="student" />
        <Stack.Screen name="attendance/scan" />
        <Stack.Screen name="attendance/success" />
        <Stack.Screen name="attendance/code" />
      </Stack.Protected>

      {/* Преподаватель */}
      <Stack.Protected guard={role === "teacher"}>
        <Stack.Screen name="teacher" />
        <Stack.Screen name="attendance/[id]" />
        <Stack.Screen name="assignment/new" />
        <Stack.Screen name="assignment/grade" />
      </Stack.Protected>

      {/* Эдвайзер */}
      <Stack.Protected guard={role === "advisor"}>
        <Stack.Screen name="advisor" />
      </Stack.Protected>

      {/* Администратор */}
      <Stack.Protected guard={role === "admin"}>
        <Stack.Screen name="admin" />
        <Stack.Screen name="users/new" />
        <Stack.Screen name="users/[id]" />
        <Stack.Screen name="groups/new" />
        <Stack.Screen name="groups/[id]" />
        <Stack.Screen name="courses/new" />
        <Stack.Screen name="courses/[id]" />
        <Stack.Screen name="lessons/new" />
      </Stack.Protected>

      {/* Карточка студента: эдвайзер (своей группы) и администратор */}
      <Stack.Protected guard={role === "advisor" || role === "admin"}>
        <Stack.Screen name="students/[id]" />
      </Stack.Protected>

      {/* Пара и задание: студент и преподаватель (что именно видно — решает RLS) */}
      <Stack.Protected guard={role === "student" || role === "teacher"}>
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
