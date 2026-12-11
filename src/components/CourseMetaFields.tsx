import { Chip } from "@/components/Chip";
import { getSemesters } from "@/lib/api/adminCourses";
import { Semester } from "@/types";
import { useEffect, useState } from "react";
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
  semesterId: number | null;
  onSemester: (v: number | null) => void;
};

// Код, кредиты и цвет — общие поля для создания и изменения дисциплины
export function CourseMetaFields({
  code,
  onCode,
  credits,
  onCredits,
  color,
  onColor,
  semesterId,
  onSemester,
}: Props) {
  const [semesters, setSemesters] = useState<Semester[]>([]);

  useEffect(() => {
    getSemesters()
      .then((list) => {
        setSemesters(list);
        // Семестр не выбран — подставляем текущий (в который попадает сегодняшний день)
        if (semesterId === null && list.length > 0) {
          const today = new Date().toISOString().slice(0, 10);
          const current = list.find((s) => s.starts_on <= today && today <= s.ends_on);
          onSemester((current ?? list[0]).id);
        }
      })
      .catch(() => setSemesters([]));
    // только при первом показе формы
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Семестр</Text>
        <View className="flex-row flex-wrap gap-2">
          {semesters.map((s) => (
            <Chip
              key={s.id}
              label={s.title.replace(" учебный год", "")}
              selected={s.id === semesterId}
              onPress={() => onSemester(s.id)}
            />
          ))}
        </View>
      </View>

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
