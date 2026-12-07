import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";
import { useAuth } from "@/lib/auth";
import { Text } from "react-native";

// Заготовка: сводка по группе появится в День 21
export default function AdvisorHome() {
  const { profile } = useAuth();
  const firstName = profile?.full_name.split(" ")[1] ?? "";

  return (
    <Screen>
      <Text className="text-ink text-2xl font-extrabold">Привет, {firstName}</Text>
      <Text className="text-ink text-lg font-extrabold">Моя группа</Text>
      <EmptyState
        title="Раздел в разработке"
        text="Здесь будет сводка по посещаемости и успеваемости группы"
      />
    </Screen>
  );
}
