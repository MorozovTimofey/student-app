import { AuthProvider, useAuth } from "@/lib/auth";
import { ThemeProvider, useTheme } from "@/lib/theme";
import { UnreadProvider } from "@/lib/unread";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { KeyboardProvider } from "react-native-keyboard-controller";
import "../../global.css";

// Какие экраны открыты какой роли.
// Экран, не попавший ни в одну открытую группу, для пользователя просто не существует:
// переход на него вернёт на главную. Это защита интерфейса, а настоящая защита данных —
// правила RLS и проверки в SQL-функциях на сервере.
function RootNavigator() {
  const { session, profile } = useAuth();
  const { scheme, colors } = useTheme();
  const role = profile?.role;

  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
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
          <Stack.Screen name="users/import" />
          <Stack.Screen name="users/[id]" />
          <Stack.Screen name="groups/new" />
          <Stack.Screen name="groups/[id]" />
          <Stack.Screen name="courses/new" />
          <Stack.Screen name="courses/[id]" />
          <Stack.Screen name="lessons/new" />
          <Stack.Screen name="semesters" />
        </Stack.Protected>

        {/* Карточка студента: эдвайзер (своей группы) и администратор */}
        <Stack.Protected guard={role === "advisor" || role === "admin"}>
          <Stack.Screen name="students/[id]" />
        </Stack.Protected>

        {/* Транскрипт: свой — студент; студента группы — эдвайзер и администратор */}
        <Stack.Protected guard={role === "student" || role === "advisor" || role === "admin"}>
          <Stack.Screen name="grades" />
        </Stack.Protected>

        {/* Пара и задание: студент и преподаватель (что именно видно — решает RLS) */}
        <Stack.Protected guard={role === "student" || role === "teacher"}>
          <Stack.Screen name="lesson/[id]" />
          <Stack.Screen name="assignment/[id]" />
          <Stack.Screen name="course/[id]" />
        </Stack.Protected>

        {/* Чат: все, кроме администратора */}
        <Stack.Protected guard={!!role && role !== "admin"}>
          <Stack.Screen name="chat/[id]" />
          <Stack.Screen name="chat/new" />
        </Stack.Protected>

        {/* Писать объявления: преподаватель, эдвайзер, администратор */}
        <Stack.Protected guard={role === "teacher" || role === "advisor" || role === "admin"}>
          <Stack.Screen name="announcements/new" />
        </Stack.Protected>

        {/* Всем вошедшим */}
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="settings" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    // KeyboardProvider — общий наблюдатель за клавиатурой (нужен экрану чата)
    <KeyboardProvider>
      <ThemeProvider>
        <AuthProvider>
          <UnreadProvider>
            <RootNavigator />
          </UnreadProvider>
        </AuthProvider>
      </ThemeProvider>
    </KeyboardProvider>
  );
}
