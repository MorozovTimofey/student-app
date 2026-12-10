import { Avatar } from "@/components/Avatar";
import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Chip } from "@/components/Chip";
import { Screen } from "@/components/Screen";
import { pickFile } from "@/lib/api/files";
import { changePassword, updateMyProfile, uploadAvatar } from "@/lib/api/profile";
import { signOut, signOutEverywhere, useAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import { ROLE_NAMES } from "@/lib/roles";
import { ThemePreference, useTheme } from "@/lib/theme";
import Constants from "expo-constants";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "Как в системе" },
  { value: "light", label: "Светлая" },
  { value: "dark", label: "Тёмная" },
];

// Небольшая строка «Подпись — значение» внутри карточки
function InfoRow({ label, value, first }: { label: string; value: string; first?: boolean }) {
  return (
    <View className={`flex-row justify-between py-3 gap-4 ${first ? "" : "border-t border-line dark:border-line-night"}`}>
      <Text className="text-muted dark:text-muted-night">{label}</Text>
      <Text className="text-ink dark:text-ink-night font-semibold flex-1 text-right" numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export default function SettingsScreen() {
  const { profile, session, refreshProfile } = useAuth();
  const { preference, setPreference } = useTheme();

  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [busy, setBusy] = useState<string | null>(null); // какая кнопка сейчас работает
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  if (!profile) return null;

  // Общая обёртка: крутилка на нужной кнопке и сообщение об итоге
  async function run(key: string, action: () => Promise<unknown>, success: string) {
    setBusy(key);
    setMessage(null);
    try {
      await action();
      setMessage({ text: success, ok: true });
    } catch (e) {
      setMessage({ text: getErrorMessage(e), ok: false });
    } finally {
      setBusy(null);
    }
  }

  async function handleAvatar() {
    const file = await pickFile(["image/jpeg", "image/png", "image/webp"]);
    if (!file) return;
    await run(
      "avatar",
      async () => {
        const path = await uploadAvatar(profile!.id, file);
        await updateMyProfile(profile!.full_name, path);
        await refreshProfile();
      },
      "Фото обновлено",
    );
  }

  function handleRemoveAvatar() {
    run(
      "avatar",
      async () => {
        await updateMyProfile(profile!.full_name, null);
        await refreshProfile();
      },
      "Фото удалено",
    );
  }

  function handleName() {
    run(
      "name",
      async () => {
        await updateMyProfile(fullName, profile!.avatar_path);
        await refreshProfile();
      },
      "Имя сохранено",
    );
  }

  function handlePassword() {
    if (password.length < 8) {
      setMessage({ text: "Пароль — не короче 8 символов", ok: false });
      return;
    }
    if (password !== password2) {
      setMessage({ text: "Пароли не совпадают", ok: false });
      return;
    }
    run(
      "password",
      async () => {
        await changePassword(password);
        setPassword("");
        setPassword2("");
      },
      "Пароль изменён",
    );
  }

  return (
    <Screen>
      <BackButton />
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Настройки</Text>

      {/* Аватар */}
      <View className="items-center gap-3">
        <Avatar name={profile.full_name} path={profile.avatar_path} size={96} />
        <View className="flex-row gap-4">
          <Pressable onPress={handleAvatar} disabled={busy !== null}>
            <Text className="text-primary dark:text-primary-night font-semibold">
              {busy === "avatar" ? "Загрузка…" : "Сменить фото"}
            </Text>
          </Pressable>
          {profile.avatar_path ? (
            <Pressable onPress={handleRemoveAvatar} disabled={busy !== null}>
              <Text className="text-red-600 font-semibold">Удалить</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {message ? (
        <Text className={message.ok ? "text-green-600 text-center" : "text-red-600 text-center"}>
          {message.text}
        </Text>
      ) : null}

      {/* Имя */}
      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Имя</Text>
        <TextInput
          value={fullName}
          onChangeText={setFullName}
          className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night"
        />
      </View>
      <Button
        title="Сохранить имя"
        variant="secondary"
        onPress={handleName}
        loading={busy === "name"}
        disabled={fullName.trim() === profile.full_name}
      />

      {/* Учётная запись */}
      <Card className="py-1">
        <InfoRow first label="Почта" value={session?.user.email ?? ""} />
        <InfoRow label="Роль" value={ROLE_NAMES[profile.role]} />
        {profile.groups ? <InfoRow label="Группа" value={profile.groups.name} /> : null}
      </Card>

      {/* Тема */}
      <Text className="text-ink dark:text-ink-night text-xl font-extrabold mt-2">Оформление</Text>
      <View className="flex-row flex-wrap gap-2">
        {THEMES.map((item) => (
          <Chip
            key={item.value}
            label={item.label}
            selected={preference === item.value}
            onPress={() => setPreference(item.value)}
          />
        ))}
      </View>

      {/* Пароль */}
      <Text className="text-ink dark:text-ink-night text-xl font-extrabold mt-2">Пароль</Text>
      <TextInput
        value={password}
        onChangeText={setPassword}
        placeholder="Новый пароль"
        placeholderTextColor="#8C899E"
        secureTextEntry
        autoCapitalize="none"
        className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night"
      />
      <TextInput
        value={password2}
        onChangeText={setPassword2}
        placeholder="Повторите пароль"
        placeholderTextColor="#8C899E"
        secureTextEntry
        autoCapitalize="none"
        className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night"
      />
      <Button
        title="Сменить пароль"
        variant="secondary"
        onPress={handlePassword}
        loading={busy === "password"}
        disabled={!password}
      />

      {/* О приложении */}
      <Text className="text-ink dark:text-ink-night text-xl font-extrabold mt-2">О приложении</Text>
      <Card className="py-1">
        <InfoRow first label="Версия" value={Constants.expoConfig?.version ?? "—"} />
        <InfoRow label="Автор" value="Морозов Тимофей, ИС242(3)" />
        <InfoRow label="Университет" value="«Туран», ВШ ИТ" />
      </Card>
      <Text className="text-muted dark:text-muted-night text-xs text-center">
        Дипломный проект: мобильное приложение для взаимодействия студентов,
        преподавателей и эдвайзеров
      </Text>

      {/* Выход */}
      <Button title="Выйти" variant="danger" onPress={signOut} className="mt-4" />
      <Button
        title="Выйти на всех устройствах"
        variant="secondary"
        onPress={() => run("all", signOutEverywhere, "")}
        loading={busy === "all"}
      />
      <Text className="text-muted dark:text-muted-night text-xs text-center">
        Другие устройства выйдут в течение минуты или сразу, когда их откроют
      </Text>
    </Screen>
  );
}
