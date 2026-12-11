import { SkeletonList } from "@/components/Skeleton";
import { HomeHeader } from "@/components/HomeHeader";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Pill } from "@/components/Pill";
import { Screen } from "@/components/Screen";
import { getUsers } from "@/lib/api/admin";
import { getErrorMessage } from "@/lib/errors";
import { ROLE_NAMES, ROLE_TONES, ROLES } from "@/lib/roles";
import { Role, UserRow } from "@/types";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

export default function AdminUsers() {
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<Role | null>(null);

  const load = useCallback(() => {
    setError("");
    return getUsers()
      .then(setUsers)
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  // Вернулись с экрана создания или редактирования — список обновится
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Поиск по имени и почте + фильтр по роли — вычисляем, а не храним
  const query = search.trim().toLowerCase();
  const visible = (users ?? []).filter((user) => {
    const matchesRole = roleFilter === null || user.role === roleFilter;
    const matchesSearch =
      query === "" ||
      user.full_name.toLowerCase().includes(query) ||
      (user.email ?? "").toLowerCase().includes(query);
    return matchesRole && matchesSearch;
  });

  return (
    <Screen onRefresh={load}>
      <HomeHeader title="Пользователи" />

      <View className="flex-row gap-3">
        <View className="flex-1">
          <Button title="Добавить" onPress={() => router.push("/users/new")} />
        </View>
        <View className="flex-1">
          <Button
            title="Импорт CSV"
            variant="secondary"
            onPress={() => router.push("/users/import")}
          />
        </View>
      </View>

      <View className="flex-row items-center bg-card dark:bg-card-night rounded-2xl px-4 gap-3">
        <Icon name="search-outline" size={20} className="text-muted dark:text-muted-night" />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Поиск по имени или почте"
          placeholderTextColor="#8C899E"
          autoCapitalize="none"
          className="flex-1 py-4 text-ink dark:text-ink-night"
        />
      </View>

      <View className="flex-row flex-wrap gap-2">
        <Chip
          label={`Все · ${users?.length ?? 0}`}
          selected={roleFilter === null}
          onPress={() => setRoleFilter(null)}
        />
        {ROLES.map((role) => (
          <Chip
            key={role}
            label={ROLE_NAMES[role]}
            selected={roleFilter === role}
            onPress={() => setRoleFilter(role)}
          />
        ))}
      </View>

      {error ? (
        <ErrorState text={error} onRetry={load} />
      ) : users === null ? (
        <SkeletonList count={4} />
      ) : visible.length === 0 ? (
        <EmptyState title="Никого не найдено" text="Измените поиск или фильтр" />
      ) : (
        <Card className="py-1">
          {visible.map((user, index) => (
            <Pressable
              key={user.id}
              onPress={() =>
                router.push({ pathname: "/users/[id]", params: { id: user.id } })
              }
              className={`flex-row items-center py-3 gap-3 ${
                index > 0 ? "border-t border-line dark:border-line-night" : ""
              }`}
            >
              <View className="flex-1 gap-1">
                <Text className="text-ink dark:text-ink-night font-semibold" numberOfLines={1}>
                  {user.full_name}
                </Text>
                <Text className="text-muted dark:text-muted-night text-xs" numberOfLines={1}>
                  {user.email}
                  {user.groups ? ` · ${user.groups.name}` : ""}
                </Text>
              </View>
              <Pill label={ROLE_NAMES[user.role]} tone={ROLE_TONES[user.role]} />
              <Icon name="chevron-forward" size={18} className="text-muted dark:text-muted-night" />
            </Pressable>
          ))}
        </Card>
      )}
    </Screen>
  );
}
