import { Avatar } from "@/components/Avatar";
import { useAuth } from "@/lib/auth";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

type HomeHeaderProps = {
  title: string;
  greeting?: boolean; // показать «Привет, Имя» над заголовком
};

// Шапка первой вкладки: заголовок и аватар — вход в настройки
export function HomeHeader({ title, greeting = true }: HomeHeaderProps) {
  const { profile } = useAuth();
  const fullName = profile?.full_name ?? "";
  const firstName = fullName.split(" ")[1] ?? fullName;

  return (
    <View className="flex-row items-center gap-3">
      <View className="flex-1">
        {greeting ? <Text className="text-muted dark:text-muted-night">Привет, {firstName}</Text> : null}
        <Text className="text-ink dark:text-ink-night text-3xl font-extrabold" numberOfLines={1}>
          {title}
        </Text>
      </View>
      <Pressable onPress={() => router.push("/settings")} hitSlop={8}>
        <Avatar name={fullName} path={profile?.avatar_path} size={48} />
      </Pressable>
    </View>
  );
}
