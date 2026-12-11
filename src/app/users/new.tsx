import { generatePassword } from "@/lib/password";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { RoleGroupPicker } from "@/components/RoleGroupPicker";
import { Screen } from "@/components/Screen";
import { createUser, getGroups } from "@/lib/api/admin";
import { getErrorMessage } from "@/lib/errors";
import { Group, Role } from "@/types";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

export default function NewUserScreen() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState(() => generatePassword());
  const [role, setRole] = useState<Role>("student");
  const [groupId, setGroupId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);

  useEffect(() => {
    getGroups()
      .then(setGroups)
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  async function handleSave() {
    if (!fullName.trim()) {
      setError("Введите ФИО");
      return;
    }
    if (!email.includes("@")) {
      setError("Введите корректную почту");
      return;
    }
    if (password.length < 8) {
      setError("Пароль — не короче 8 символов");
      return;
    }

    setError("");
    setBusy(true);
    try {
      await createUser({
        email: email.trim(),
        password,
        full_name: fullName.trim(),
        role,
        group_id: role === "student" ? groupId : null,
      });
      setCreated(true);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  // После создания показываем данные для входа — их нужно передать человеку
  if (created) {
    return (
      <Screen>
        <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Пользователь создан</Text>
        <Text className="text-muted dark:text-muted-night">
          Передайте эти данные для входа. Пароль больше нигде не покажется.
        </Text>
        <View className="bg-primary-soft dark:bg-primary-soft-night rounded-2xl p-4 gap-2">
          <Text className="text-primary-dark dark:text-primary-dark-night">Почта</Text>
          <Text className="text-ink dark:text-ink-night text-lg font-bold" selectable>
            {email.trim().toLowerCase()}
          </Text>
          <Text className="text-primary-dark dark:text-primary-dark-night mt-2">Пароль</Text>
          <Text className="text-ink dark:text-ink-night text-lg font-bold tracking-widest" selectable>
            {password}
          </Text>
        </View>
        <Button title="Готово" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Pressable
        onPress={() => router.back()}
        className="w-11 h-11 rounded-2xl bg-card dark:bg-card-night items-center justify-center self-start"
      >
        <Icon name="chevron-back" size={22} className="text-ink dark:text-ink-night" />
      </Pressable>

      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Новый пользователь</Text>

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">ФИО</Text>
        <TextInput
          value={fullName}
          onChangeText={setFullName}
          placeholder="Фамилия Имя"
          placeholderTextColor="#8C899E"
          className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night"
        />
      </View>

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Почта</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="почта@turan-edu.kz"
          placeholderTextColor="#8C899E"
          autoCapitalize="none"
          keyboardType="email-address"
          className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night"
        />
      </View>

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Временный пароль</Text>
        <View className="flex-row items-center bg-card dark:bg-card-night rounded-2xl pl-4 pr-2 gap-2">
          <TextInput
            value={password}
            onChangeText={setPassword}
            autoCapitalize="none"
            className="flex-1 py-4 text-ink dark:text-ink-night tracking-widest"
          />
          <Pressable
            onPress={() => setPassword(generatePassword())}
            className="w-10 h-10 rounded-xl bg-bg dark:bg-bg-night items-center justify-center"
          >
            <Icon name="refresh" size={18} className="text-primary dark:text-primary-night" />
          </Pressable>
        </View>
      </View>

      <RoleGroupPicker
        role={role}
        onRoleChange={setRole}
        groupId={groupId}
        onGroupChange={setGroupId}
        groups={groups}
      />

      {error ? <Text className="text-red-600">{error}</Text> : null}

      <Button title="Создать" onPress={handleSave} loading={busy} />
    </Screen>
  );
}
