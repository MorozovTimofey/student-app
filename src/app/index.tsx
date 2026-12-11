import { useAuth } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/roles";
import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";

export default function Index() {
  const { session, profile, loading } = useAuth();

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg dark:bg-bg-night">
        <ActivityIndicator />
      </View>
    );
  }
  if (!session) return <Redirect href="/login" />;
  if (!profile) return <Redirect href="/login" />;
  return <Redirect href={ROLE_HOME[profile.role]} />;
}
