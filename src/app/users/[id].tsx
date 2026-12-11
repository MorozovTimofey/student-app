import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { RoleGroupPicker } from "@/components/RoleGroupPicker";
import { Screen } from "@/components/Screen";
import { getGroups, getUser, updateUser } from "@/lib/api/admin";
import { useAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import { Group, Role, UserRow } from "@/types";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

export default function EditUserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const [user, setUser] = useState<UserRow | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [role, setRole] = useState<Role>("student");
  const [groupId, setGroupId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([getUser(id), getGroups()])
      .then(([loadedUser, loadedGroups]) => {
        setUser(loadedUser);
        setGroups(loadedGroups);
        // Заполняем форму текущими значениями
        setRole(loadedUser.role);
        setGroupId(loadedUser.group_id);
      })
      .catch((e) => setError(getErrorMessage(e)));
  }, [id]);

  if (!user) {
    return (
      <Screen>
        {error ? <Text className="text-red-600">{error}</Text> : <ActivityIndicator />}
      </Screen>
    );
  }

  const isMe = user.id === profile?.id;
  const changed = role !== user.role || groupId !== user.group_id;

  async function handleSave() {
    setError("");
    setBusy(true);
    try {
      await updateUser(user!.id, role, role === "student" ? groupId : null);
      router.back();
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

      <View className="gap-1">
        <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">{user.full_name}</Text>
        <Text className="text-muted dark:text-muted-night">{user.email}</Text>
      </View>

      {isMe ? (
        <Card>
          <Text className="text-muted dark:text-muted-night">
            Это ваш аккаунт. Свою роль администратора изменить нельзя — иначе
            в системе может не остаться ни одного администратора.
          </Text>
        </Card>
      ) : (
        <>
          <RoleGroupPicker
            role={role}
            onRoleChange={setRole}
            groupId={groupId}
            onGroupChange={setGroupId}
            groups={groups}
          />

          {error ? <Text className="text-red-600">{error}</Text> : null}

          <Button
            title="Сохранить"
            onPress={handleSave}
            loading={busy}
            disabled={!changed}
          />
        </>
      )}
    </Screen>
  );
}
