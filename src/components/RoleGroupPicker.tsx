import { Chip } from "@/components/Chip";
import { ROLE_NAMES, ROLES } from "@/lib/roles";
import { Group, Role } from "@/types";
import { Text, View } from "react-native";

type RoleGroupPickerProps = {
  role: Role;
  onRoleChange: (role: Role) => void;
  groupId: number | null;
  onGroupChange: (groupId: number | null) => void;
  groups: Group[];
};

// Выбор роли, а для студента — ещё и группы.
// Общий для экранов создания и редактирования пользователя.
export function RoleGroupPicker({
  role,
  onRoleChange,
  groupId,
  onGroupChange,
  groups,
}: RoleGroupPickerProps) {
  return (
    <>
      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Роль</Text>
        <View className="flex-row flex-wrap gap-2">
          {ROLES.map((item) => (
            <Chip
              key={item}
              label={ROLE_NAMES[item]}
              selected={item === role}
              onPress={() => onRoleChange(item)}
            />
          ))}
        </View>
      </View>

      {/* Группа есть только у студента */}
      {role === "student" ? (
        <View className="gap-2">
          <Text className="text-muted dark:text-muted-night font-semibold">Группа</Text>
          <View className="flex-row flex-wrap gap-2">
            <Chip
              label="Без группы"
              selected={groupId === null}
              onPress={() => onGroupChange(null)}
            />
            {groups.map((group) => (
              <Chip
                key={group.id}
                label={group.name}
                selected={group.id === groupId}
                onPress={() => onGroupChange(group.id)}
              />
            ))}
          </View>
        </View>
      ) : null}
    </>
  );
}
