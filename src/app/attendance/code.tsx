import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { markAttendance } from "@/lib/api/attendance";
import { getErrorMessage } from "@/lib/errors";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, TextInput } from "react-native";

export default function AttendanceCode() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit() {
    setBusy(true);
    try {
      const lessonId = await markAttendance(code);
      router.replace({
        pathname: "/attendance/success",
        params: { lessonId: String(lessonId) },
      });
    } catch (e) {
      const message = getErrorMessage(e);
      setError(message ?? "Не удалось отметиться");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Pressable
        onPress={() => router.back()}
        className="w-11 h-11 rounded-2xl bg-card dark:bg-card-night items-center justify-center self-start"
      >
        <Icon name="chevron-back" size={22} className="text-ink dark:text-ink-night" />
      </Pressable>

      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Введите код</Text>
      <Text className="text-muted dark:text-muted-night">
        Преподаватель показывает 4 цифры на экране
      </Text>

      <TextInput
        keyboardType="number-pad"
        maxLength={4}
        value={code}
        onChangeText={(text) => {
          setCode(text);
          setError("");
        }}
        autoFocus
        className="bg-card dark:bg-card-night rounded-2xl py-5 text-center text-4xl font-extrabold tracking-widest text-ink dark:text-ink-night"
      />

      {error ? <Text className="text-red-600 text-sm">{error}</Text> : null}

      <Button
        title="Отметиться"
        disabled={code.length !== 4}
        loading={busy}
        onPress={handleSubmit}
      />
    </Screen>
  );
}
