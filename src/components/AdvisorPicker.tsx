import { Chip } from "@/components/Chip";
import { Text, View } from "react-native";

type AdvisorPickerProps = {
  advisors: { id: string; full_name: string }[];
  value: string | null;
  onChange: (advisorId: string | null) => void;
};

// Выбор куратора группы из эдвайзеров
export function AdvisorPicker({ advisors, value, onChange }: AdvisorPickerProps) {
  return (
    <View className="gap-2">
      <Text className="text-muted font-semibold">Куратор (эдвайзер)</Text>
      <View className="flex-row flex-wrap gap-2">
        <Chip label="Не назначен" selected={value === null} onPress={() => onChange(null)} />
        {advisors.map((advisor) => (
          <Chip
            key={advisor.id}
            label={advisor.full_name}
            selected={advisor.id === value}
            onPress={() => onChange(advisor.id)}
          />
        ))}
      </View>
      {advisors.length === 0 ? (
        <Text className="text-muted text-xs">
          Эдвайзеров пока нет — назначьте роль «Эдвайзер» во вкладке «Пользователи»
        </Text>
      ) : null}
    </View>
  );
}
