import { Chip } from "@/components/Chip";
import { Pressable, Text, TextInput, View } from "react-native";

// Цвета карточек дисциплин — как плитки курсов в Canvas
export const COURSE_COLORS = [
  "#4B3BF0", "#1B7F6B", "#3F4E3A", "#D3281C", "#C2185B", "#0277BD", "#E07A1F", "#6A1B9A",
];

type Props = {
  code: string;
  onCode: (v: string) => void;
  credits: number | null;
  onCredits: (v: number | null) => void;
  color: string;
  onColor: (v: string) => void;
};

// Код, кредиты и цвет — общие поля для создания и изменения дисциплины
export function CourseMetaFields({ code, onCode, credits, onCredits, color, onColor }: Props) {
  return (
    <>
      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Код</Text>
        <TextInput
          value={code}
          onChangeText={onCode}
          placeholder="Например: RMP B01"
          placeholderTextColor="#8C899E"
          autoCapitalize="characters"
          className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night"
        />
      </View>

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Кредиты</Text>
        <View className="flex-row flex-wrap gap-2">
          {[3, 4, 5, 6].map((n) => (
            <Chip key={n} label={String(n)} selected={credits === n} onPress={() => onCredits(credits === n ? null : n)} />
          ))}
        </View>
      </View>

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Цвет карточки</Text>
        <View className="flex-row flex-wrap gap-3">
          {COURSE_COLORS.map((c) => (
            <Pressable
              key={c}
              onPress={() => onColor(c)}
              style={{ backgroundColor: c }}
              className={`w-10 h-10 rounded-full ${color === c ? "border-4 border-accent" : ""}`}
            />
          ))}
        </View>
      </View>
    </>
  );
}
