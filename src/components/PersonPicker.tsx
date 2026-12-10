import { Chip } from "@/components/Chip";
import { Person } from "@/types";
import { Text, View } from "react-native";

type PersonPickerProps = {
  label: string;
  people: Person[];
  value: string | null;
  onChange: (id: string | null) => void;
  emptyHint: string; // подсказка, если выбирать не из кого
};

// Выбор одного человека из списка: куратора группы, преподавателя дисциплины
export function PersonPicker({ label, people, value, onChange, emptyHint }: PersonPickerProps) {
  return (
    <View className="gap-2">
      <Text className="text-muted dark:text-muted-night font-semibold">{label}</Text>
      <View className="flex-row flex-wrap gap-2">
        <Chip label="Не назначен" selected={value === null} onPress={() => onChange(null)} />
        {people.map((person) => (
          <Chip
            key={person.id}
            label={person.full_name}
            selected={person.id === value}
            onPress={() => onChange(person.id)}
          />
        ))}
      </View>
      {people.length === 0 ? <Text className="text-muted dark:text-muted-night text-xs">{emptyHint}</Text> : null}
    </View>
  );
}
