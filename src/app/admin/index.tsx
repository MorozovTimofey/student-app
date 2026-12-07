import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";
import { Text } from "react-native";

// Заготовка: управление пользователями появится в День 16
export default function AdminHome() {
  return (
    <Screen>
      <Text className="text-ink text-3xl font-extrabold">Пользователи</Text>
      <EmptyState
        title="Раздел в разработке"
        text="Здесь администратор будет добавлять пользователей и назначать роли"
      />
    </Screen>
  );
}
