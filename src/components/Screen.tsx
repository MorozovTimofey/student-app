import { useTheme } from "@/lib/theme";
import { ReactNode, useState } from "react";
import { RefreshControl, ScrollView } from "react-native";

type ScreenProps = {
  children: ReactNode;
  // Если передать — экран можно обновить, потянув вниз
  onRefresh?: () => Promise<unknown> | void;
};

export function Screen({ children, onRefresh }: ScreenProps) {
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);

  async function handleRefresh() {
    if (!onRefresh) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      // короткая пауза, чтобы индикатор не мигал
      setTimeout(() => setRefreshing(false), 300);
    }
  }

  return (
    <ScrollView
      className="flex-1 bg-bg dark:bg-bg-night"
      contentContainerClassName="px-5 pt-16 pb-10 gap-4"
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.card}
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  );
}
