import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { supabase } from "@/lib/supabase";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

// Демо-аккаунты всех ролей — для тестирования и показа на защите
const TEST_ACCOUNTS = [
  { label: "Студент", email: "student1@test.kz" },
  { label: "Студент 2", email: "student2@test.kz" },
  { label: "Преподаватель", email: "teacher@test.kz" },
  { label: "Эдвайзер", email: "advisor@test.kz" },
  { label: "Администратор", email: "admin@test.kz" },
];
const TEST_PASSWORD = "Test12345!";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  // Один вход на оба случая: из полей и из быстрых кнопок
  async function signIn(emailValue: string, passwordValue: string) {
    setError("");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: emailValue.trim(),
      password: passwordValue,
    });
    if (error) setError("Неверная почта или пароль");
    setBusy(false);
  }

  return (
    <View className="flex-1 bg-bg dark:bg-bg-night px-5 justify-center gap-3">
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Вход</Text>
      <Text className="text-muted dark:text-muted-night mb-4">Корпоративная почта университета</Text>

      <View className="gap-1">
        <Text className="text-muted dark:text-muted-night text-sm">Почта</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="почта@turan-edu.kz"
          autoCapitalize="none"
          keyboardType="email-address"
          placeholderTextColor="#8C899E"
          className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 border border-line dark:border-line-night text-ink dark:text-ink-night"
        />
      </View>

      <View className="gap-1">
        <Text className="text-muted dark:text-muted-night text-sm">Пароль</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="пароль"
          autoCapitalize="none"
          secureTextEntry
          placeholderTextColor="#8C899E"
          className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 border border-line dark:border-line-night text-ink dark:text-ink-night"
        />
      </View>

      {error ? <Text className="text-red-600 text-sm">{error}</Text> : null}

      <Button
        title="Войти"
        onPress={() => signIn(email, password)}
        loading={busy}
      />

      {/* Демо-вход: спрятан за ссылкой, чтобы не мешать обычному входу */}
      <Pressable onPress={() => setDemoOpen(!demoOpen)} className="mt-6 self-center" hitSlop={8}>
        <Text className="text-primary dark:text-primary-night font-semibold">
          {demoOpen ? "Скрыть демо-вход" : "Демо-вход"}
        </Text>
      </Pressable>
      {demoOpen ? (
        <View className="flex-row flex-wrap justify-center gap-2">
          {TEST_ACCOUNTS.map((account) => (
            <Chip
              key={account.email}
              label={account.label}
              selected={false}
              onPress={() => signIn(account.email, TEST_PASSWORD)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}
