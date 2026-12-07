import { DatePicker } from "@/components/DatePicker";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";

type DateFieldProps = {
  label: string;
  value: Date | null; // выбранный день (для календаря)
  valueText: string | null; // что написать в поле
  placeholder: string; // что написать, если даты нет
  open: boolean; // раскрыт ли календарь
  onToggle: () => void; // открыть / закрыть
  onChange: (date: Date) => void;
  minDate?: Date;
  onClear?: () => void; // очистить дату (для необязательных полей)
};

export function DateField({
  label,
  value,
  valueText,
  placeholder,
  open,
  onToggle,
  onChange,
  minDate,
  onClear,
}: DateFieldProps) {
  return (
    <View className="gap-2">
      <Text className="text-muted font-semibold">{label}</Text>

      <Pressable
        onPress={onToggle}
        className={`flex-row items-center bg-white rounded-2xl px-4 py-4 gap-3 ${
          open ? "border border-primary" : ""
        }`}
      >
        <Ionicons name="calendar-outline" size={20} color="#4B3BF0" />
        <Text
          className={`flex-1 ${valueText ? "text-ink font-semibold" : "text-muted"}`}
        >
          {valueText ?? placeholder}
        </Text>
        {onClear && value ? (
          <Pressable onPress={onClear} hitSlop={8}>
            <Ionicons name="close" size={18} color="#5E5B72" />
          </Pressable>
        ) : null}
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={18}
          color="#5E5B72"
        />
      </Pressable>

      {open ? (
        <DatePicker
          value={value}
          minDate={minDate}
          onChange={(date) => {
            onChange(date);
            onToggle(); // выбрал — календарь закрылся
          }}
        />
      ) : null}
    </View>
  );
}
