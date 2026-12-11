import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { DateField } from "@/components/DateField";
import { Screen } from "@/components/Screen";
import { SkeletonList } from "@/components/Skeleton";
import { createSemester, getSemesters } from "@/lib/api/adminCourses";
import { getErrorMessage } from "@/lib/errors";
import { formatDayMonth } from "@/lib/format";
import { Semester } from "@/types";
import { useCallback, useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";

// «2027-01-10» → «10 января 2027»
function dateText(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  return `${formatDayMonth(new Date(y, m - 1, d))} ${y}`;
}

// Семестры: список и новый семестр (для администратора)
export default function SemestersScreen() {
  const [items, setItems] = useState<Semester[] | null>(null);
  const [title, setTitle] = useState("");
  const [from, setFrom] = useState<Date | null>(null);
  const [to, setTo] = useState<Date | null>(null);
  const [open, setOpen] = useState<"from" | "to" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    getSemesters()
      .then(setItems)
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreate() {
    if (!title.trim() || !from || !to) return setError("Заполните название и даты");
    if (to <= from) return setError("Конец семестра должен быть позже начала");
    setBusy(true);
    setError("");
    try {
      await createSemester(title.trim(), from, to);
      setTitle("");
      setFrom(null);
      setTo(null);
      load();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <BackButton />
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Семестры</Text>

      {items === null ? (
        <SkeletonList count={2} />
      ) : (
        <Card className="py-1">
          {items.map((s, index) => (
            <View key={s.id} className={`py-3 gap-0.5 ${index > 0 ? "border-t border-line dark:border-line-night" : ""}`}>
              <Text className="text-ink dark:text-ink-night font-semibold">{s.title}</Text>
              <Text className="text-muted dark:text-muted-night text-xs">
                {dateText(s.starts_on)} — {dateText(s.ends_on)}
              </Text>
            </View>
          ))}
        </Card>
      )}

      <Text className="text-ink dark:text-ink-night text-xl font-extrabold mt-2">Новый семестр</Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="2027–2028 учебный год, 1 семестр (2027, осень)"
        placeholderTextColor="#8C899E"
        className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night"
      />
      <DateField
        label="Начало"
        value={from}
        valueText={from ? formatDayMonth(from) + " " + from.getFullYear() : null}
        placeholder="Выберите дату"
        open={open === "from"}
        onToggle={() => setOpen(open === "from" ? null : "from")}
        onChange={setFrom}
      />
      <DateField
        label="Конец"
        value={to}
        valueText={to ? formatDayMonth(to) + " " + to.getFullYear() : null}
        placeholder="Выберите дату"
        open={open === "to"}
        onToggle={() => setOpen(open === "to" ? null : "to")}
        onChange={setTo}
        minDate={from ?? undefined}
      />
      {error ? <Text className="text-red-600">{error}</Text> : null}
      <Button title="Добавить семестр" onPress={handleCreate} loading={busy} />
    </Screen>
  );
}
