import { Icon } from "@/components/Icon";
import { DatePicker } from "@/components/DatePicker";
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
      <Text className="text-muted dark:text-muted-night font-semibold">{label}</Text>

      <Pressable
        onPress={onToggle}
        className={`flex-row items-center bg-card dark:bg-card-night rounded-2xl px-4 py-4 gap-3 ${
          open ? "border border-primary dark:border-primary-night" : ""
        }`}
      >
        <Icon name="calendar-outline" size={20} className="text-primary dark:text-primary-night" />
        <Text
          className={`flex-1 ${valueText ? "text-ink dark:text-ink-night font-semibold" : "text-muted dark:text-muted-night"}`}
        >
          {valueText ?? placeholder}
        </Text>
        {onClear && value ? (
          <Pressable onPress={onClear} hitSlop={8}>
            <Icon name="close" size={18} className="text-muted dark:text-muted-night" />
          </Pressable>
        ) : null}
        <Icon
          name={open ? "chevron-up" : "chevron-down"}
          size={18}
          className="text-muted dark:text-muted-night"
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
