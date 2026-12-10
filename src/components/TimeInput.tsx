import { Text, TextInput, View } from "react-native";

type TimeInputProps = {
  label: string;
  value: string; // "10:00"
  onChange: (value: string) => void;
};

// Проверка «ЧЧ:ММ»: часы 0–23, минуты 0–59
export function isValidTime(value: string) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value);
  return !!m && Number(m[1]) < 24 && Number(m[2]) < 60;
}

// Поле времени: набираешь цифры, двоеточие ставится само (1000 → 10:00)
export function TimeInput({ label, value, onChange }: TimeInputProps) {
  function handleChange(text: string) {
    const digits = text.replace(/\D/g, "").slice(0, 4);
    onChange(digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits);
  }

  const invalid = value.length === 5 && !isValidTime(value);

  return (
    <View className="flex-1 gap-2">
      <Text className="text-muted dark:text-muted-night font-semibold">{label}</Text>
      <TextInput
        value={value}
        onChangeText={handleChange}
        placeholder="10:00"
        placeholderTextColor="#8C899E"
        keyboardType="number-pad"
        maxLength={5}
        className={`bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night text-lg font-bold text-center ${
          invalid ? "border border-red-500" : ""
        }`}
      />
    </View>
  );
}
