import { useTheme } from "@/lib/theme";

// Общие настройки панели вкладок для всех ролей — с цветами текущей темы
export function useTabOptions() {
  const { colors } = useTheme();
  return {
    headerShown: false,
    tabBarActiveTintColor: colors.primary,
    tabBarInactiveTintColor: colors.muted,
    tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
    sceneStyle: { backgroundColor: colors.bg },
  };
}
