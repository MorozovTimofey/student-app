import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { supabase } from "@/lib/supabase";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";

// Тестовые аккаунты — кнопки видны только в режиме разработки (__DEV__)
const TEST_ACCOUNTS = [
  { label: "Преподаватель", email: "teacher@test.kz" },
  { label: "Студент 1", email: "student1@test.kz" },
  { label: "Студент 2", email: "student2@test.kz" },
];
const TEST_PASSWORD = "Test12345!";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
    <View className="flex-1 bg-bg px-5 justify-center gap-3">
      <Text className="text-ink text-3xl font-extrabold">Вход</Text>
      <Text className="text-muted mb-4">Корпоративная почта университета</Text>

      <View className="gap-1">
        <Text className="text-muted text-sm">Почта</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="почта@turan-edu.kz"
          autoCapitalize="none"
          keyboardType="email-address"
          placeholderTextColor="#8C899E"
          className="bg-white rounded-2xl px-4 py-4 border border-line text-ink"
        />
      </View>

      <View className="gap-1">
        <Text className="text-muted text-sm">Пароль</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="пароль"
          autoCapitalize="none"
          secureTextEntry
          placeholderTextColor="#8C899E"
          className="bg-white rounded-2xl px-4 py-4 border border-line text-ink"
        />
      </View>

      {error ? <Text className="text-red-600 text-sm">{error}</Text> : null}

      <Button
        title="Войти"
        onPress={() => signIn(email, password)}
        loading={busy}
      />

      {__DEV__ ? (
        <View className="gap-2 mt-6">
          <Text className="text-muted text-xs font-semibold text-center">
            Быстрый вход — только для разработки
          </Text>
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
        </View>
      ) : null}
    </View>
  );
}
