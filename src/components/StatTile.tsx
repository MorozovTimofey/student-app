import { Text, View } from "react-native";

type StatTileProps = {
  value: string;
  label: string;
  tone?: "default" | "warning";
};

// Плитка с одной цифрой: «82% · посещаемость»
export function StatTile({ value, label, tone = "default" }: StatTileProps) {
  return (
    <View className="flex-1 bg-card dark:bg-card-night rounded-2xl p-4 gap-1">
      <Text
        className={`text-2xl font-extrabold ${tone === "warning" ? "text-orange-700" : "text-ink dark:text-ink-night"}`}
      >
        {value}
      </Text>
      <Text className="text-muted dark:text-muted-night text-xs">{label}</Text>
    </View>
  );
}
