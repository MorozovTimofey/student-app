import { Pressable, Text } from "react-native";

type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

export function Chip({ label, selected, onPress }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      className={`rounded-full px-4 py-2 ${selected ? "bg-primary" : "bg-white"}`}
    >
      <Text className={`font-semibold ${selected ? "text-white" : "text-ink"}`}>
        {label}
      </Text>
    </Pressable>
  );
}
