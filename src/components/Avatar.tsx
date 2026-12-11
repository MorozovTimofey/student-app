import { Icon } from "@/components/Icon";
import { avatarUrl } from "@/lib/api/profile";
import { Image } from "expo-image";
import { Text, View } from "react-native";

type AvatarProps = {
  name: string;
  path?: string | null;
  size?: number;
};

// "Морозов Тимофей" → "МТ"
export function getInitials(fullName: string) {
  return fullName
    .split(" ")
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

// Фото пользователя или его инициалы на салатовом круге
export function Avatar({ name, path, size = 44 }: AvatarProps) {
  const url = avatarUrl(path);
  const style = { width: size, height: size, borderRadius: size / 2 };

  if (url) {
    return <Image source={{ uri: url }} style={style} contentFit="cover" transition={150} />;
  }
  return (
    <View style={style} className="bg-accent items-center justify-center">
      <Text className="text-on-accent font-extrabold" style={{ fontSize: size * 0.36 }}>
        {getInitials(name)}
      </Text>
    </View>
  );
}

// Значок группового чата
export function GroupAvatar({ icon, size = 44 }: { icon: "people" | "book"; size?: number }) {
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className="bg-primary-soft dark:bg-primary-soft-night items-center justify-center"
    >
      <Icon
        name={icon === "people" ? "people" : "book"}
        size={size * 0.45}
        className="text-primary-dark dark:text-primary-dark-night"
      />
    </View>
  );
}
