import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Chip } from "@/components/Chip";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { createUser, getGroups } from "@/lib/api/admin";
import { getErrorMessage } from "@/lib/errors";
import { generatePassword } from "@/lib/password";
import { ROLE_NAMES, ROLES } from "@/lib/roles";
import { Group, Role } from "@/types";
import { useEffect, useState } from "react";
import { Share, Text, TextInput, View } from "react-native";

// Строка списка после разбора
type Row = {
  line: number;
  fullName: string;
  email: string;
  groupId: number | null;
  groupName: string;
  error: string | null; // ошибка в самой строке — её не импортируем
};

// Итог по одному человеку
type Result = { fullName: string; email: string; password: string; error: string | null };

const EXAMPLE = "Морозов Тимофей; morozov@test.kz; ИС242(3)\nКасымова Алия; kasymova@test.kz; ИС242(3)";

// Разбор текста: каждая строка — «ФИО; почта; группа», разделитель ; или запятая
function parse(text: string, groups: Group[], role: Role): Row[] {
  const seen = new Set<string>();
  return text
    .split("\n")
    .map((raw, index) => ({ raw: raw.trim(), line: index + 1 }))
    .filter(({ raw }) => raw !== "")
    .map(({ raw, line }) => {
      const [fullName = "", email = "", groupName = ""] = raw
        .split(raw.includes(";") ? ";" : ",")
        .map((part) => part.trim());
      const group = groups.find((g) => g.name.toLowerCase() === groupName.toLowerCase());
      const emailKey = email.toLowerCase();

      let error: string | null = null;
      if (fullName.length < 2) error = "нет ФИО";
      else if (!email.includes("@")) error = "неверная почта";
      else if (seen.has(emailKey)) error = "почта повторяется";
      else if (role === "student" && groupName && !group) error = `нет группы «${groupName}»`;
      seen.add(emailKey);

      return {
        line,
        fullName,
        email: emailKey,
        groupId: role === "student" ? (group?.id ?? null) : null,
        groupName: group?.name ?? "",
        error,
      };
    });
}

export default function ImportUsersScreen() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [text, setText] = useState("");
  const [role, setRole] = useState<Role>("student");
  const [results, setResults] = useState<Result[] | null>(null);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getGroups()
      .then(setGroups)
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  const rows = parse(text, groups, role);
  const valid = rows.filter((r) => r.error === null);
  const invalid = rows.filter((r) => r.error !== null);

  // Создаём по одному через ту же серверную функцию, что и обычная форма.
  // Ошибка у одного человека не останавливает остальных
  async function handleImport() {
    setBusy(true);
    setProgress(0);
    const done: Result[] = [];
    for (const row of valid) {
      const password = generatePassword();
      try {
        await createUser({
          email: row.email,
          password,
          full_name: row.fullName,
          role,
          group_id: row.groupId,
        });
        done.push({ fullName: row.fullName, email: row.email, password, error: null });
      } catch (e) {
        done.push({ fullName: row.fullName, email: row.email, password: "", error: getErrorMessage(e) });
      }
      setProgress(done.length);
    }
    setResults(done);
    setBusy(false);
  }

  function shareResults() {
    if (!results) return;
    const lines = results
      .filter((r) => r.error === null)
      .map((r) => `${r.fullName}; ${r.email}; ${r.password}`);
    Share.share({ message: `ФИО; почта; временный пароль\n${lines.join("\n")}` });
  }

  // Экран итогов
  if (results) {
    const ok = results.filter((r) => r.error === null).length;
    return (
      <Screen>
        <BackButton />
        <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Готово</Text>
        <Text className="text-muted dark:text-muted-night -mt-2">
          Создано {ok} из {results.length}. Пароли показываются один раз — сохраните список.
        </Text>
        <Button title="Поделиться списком паролей" onPress={shareResults} disabled={ok === 0} />
        <Card className="py-1">
          {results.map((r, index) => (
            <View
              key={r.email}
              className={`flex-row items-center gap-3 py-3 ${index > 0 ? "border-t border-line dark:border-line-night" : ""}`}
            >
              <Icon
                name={r.error ? "close-circle" : "checkmark-circle"}
                size={20}
                className={r.error ? "text-red-600" : "text-green-600"}
              />
              <View className="flex-1">
                <Text className="text-ink dark:text-ink-night font-semibold" numberOfLines={1}>
                  {r.fullName}
                </Text>
                <Text className="text-muted dark:text-muted-night text-xs" numberOfLines={2}>
                  {r.error ?? `${r.email} · пароль ${r.password}`}
                </Text>
              </View>
            </View>
          ))}
        </Card>
        <Button
          title="Импортировать ещё"
          variant="secondary"
          onPress={() => {
            setResults(null);
            setText("");
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <BackButton />
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Импорт из CSV</Text>
      <Text className="text-muted dark:text-muted-night -mt-2">
        Каждая строка: ФИО; почта; группа. Можно скопировать столбцы прямо из Excel и
        заменить табуляцию на «;».
      </Text>

      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Роль для всех</Text>
        <View className="flex-row flex-wrap gap-2">
          {ROLES.map((item) => (
            <Chip
              key={item}
              label={ROLE_NAMES[item]}
              selected={item === role}
              onPress={() => setRole(item)}
            />
          ))}
        </View>
      </View>

      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={EXAMPLE}
        placeholderTextColor="#8C899E"
        multiline
        autoCapitalize="none"
        textAlignVertical="top"
        className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night min-h-40"
      />

      {rows.length > 0 ? (
        <Card className="gap-2">
          <Text className="text-ink dark:text-ink-night font-bold">
            Готово к импорту: {valid.length}
            {invalid.length > 0 ? ` · с ошибками: ${invalid.length}` : ""}
          </Text>
          {invalid.map((r) => (
            <Text key={r.line} className="text-red-600 text-xs">
              Строка {r.line}: {r.error}
            </Text>
          ))}
        </Card>
      ) : null}

      {error ? <Text className="text-red-600">{error}</Text> : null}

      <Button
        title={busy ? `Создаю ${progress} из ${valid.length}…` : `Создать ${valid.length}`}
        onPress={handleImport}
        disabled={busy || valid.length === 0}
      />
    </Screen>
  );
}
