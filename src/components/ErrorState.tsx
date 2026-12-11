import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { Text, View } from "react-native";

type ErrorStateProps = {
  text: string;
  onRetry: () => void;
};

export function ErrorState({ text, onRetry }: ErrorStateProps) {
  return (
    <View className="items-center py-16 gap-3">
      <Icon name="cloud-offline-outline" size={40} className="text-muted dark:text-muted-night" />
      <Text className="text-ink dark:text-ink-night text-lg font-bold">Не удалось загрузить</Text>
      <Text className="text-muted dark:text-muted-night text-center">{text}</Text>
      <Button
        title="Повторить"
        variant="secondary"
        onPress={onRetry}
        className="self-stretch mt-2"
      />
    </View>
  );
}
