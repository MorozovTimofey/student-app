import { Icon } from "@/components/Icon";
import { AdvisorPicker } from "@/components/AdvisorPicker";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { createGroup, getAdvisors } from "@/lib/api/groups";
import { getErrorMessage } from "@/lib/errors";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

export default function NewGroupScreen() {
  const [advisors, setAdvisors] = useState<{ id: string; full_name: string }[]>([]);
  const [name, setName] = useState("");
  const [advisorId, setAdvisorId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getAdvisors()
      .then(setAdvisors)
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  async function handleCreate() {
    if (!name.trim()) {
      setError("Введите название группы");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const id = await createGroup(name.trim(), advisorId);
      // Сразу открываем новую группу, чтобы добавить студентов.
      // replace — чтобы «назад» вёл к списку, а не к пустой форме
      router.replace({ pathname: "/groups/[id]", params: { id: String(id) } });
    } catch (e) {
      setError(getErrorMessage(e));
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

      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Новая группа</Text>

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Название</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Например: ИС242(4)"
          placeholderTextColor="#8C899E"
          autoCapitalize="characters"
          className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night"
        />
      </View>

      <AdvisorPicker advisors={advisors} value={advisorId} onChange={setAdvisorId} />

      {error ? <Text className="text-red-600">{error}</Text> : null}

      <Button title="Создать группу" onPress={handleCreate} loading={busy} />
    </Screen>
  );
}
