import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { markAttendance } from "@/lib/api/attendance";
import { getErrorMessage } from "@/lib/errors";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";

const PREFIX = "student-app:";

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);

  // Разрешение ещё загружается
  if (!permission) {
    return <View className="flex-1 bg-ink" />;
  }

  // Разрешения на камеру нет — просим
  if (!permission.granted) {
    return (
      <Screen>
        <Text className="text-ink text-2xl font-extrabold">
          Нужен доступ к камере
        </Text>
        <Text className="text-muted">
          Чтобы отсканировать QR-код на экране преподавателя
        </Text>
        <Button title="Разрешить камеру" onPress={requestPermission} />
        <Button
          title="Назад"
          variant="secondary"
          onPress={() => router.back()}
        />
      </Screen>
    );
  }

  async function handleScan({ data }: { data: string }) {
    if (locked.current) return;
    locked.current = true;

    if (!data.startsWith(PREFIX)) {
      setError("Это не QR-код отметки");
      return;
    }

    setBusy(true);
    try {
      const lessonId = await markAttendance(data.slice(PREFIX.length));
      router.replace({
        pathname: "/attendance/success",
        params: { lessonId: String(lessonId) },
      });
    } catch (e) {
      const message = getErrorMessage(e);
      setError(message ?? "Не удалось отметиться");
    } finally {
      setBusy(false);
    }
  }

  function scanAgain() {
    setError("");
    locked.current = false;
  }

  return (
    <View className="flex-1 bg-ink">
      <CameraView
        style={{ flex: 1 }}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={handleScan}
      />

      {/* Кнопка закрыть — поверх камеры */}
      <Pressable
        onPress={() => router.back()}
        className="absolute top-14 left-5 w-11 h-11 rounded-2xl bg-white items-center justify-center"
      >
        <Ionicons name="close" size={22} color="#15132B" />
      </Pressable>

      {/* Панель снизу — поверх камеры */}
      <View className="absolute bottom-0 left-0 right-0 bg-bg rounded-t-3xl p-5 pb-10 gap-3">
        {error ? (
          <>
            <Text className="text-red-600 font-bold text-center">{error}</Text>
            <Button title="Сканировать снова" onPress={scanAgain} />
          </>
        ) : (
          <Text className="text-ink font-bold text-center">
            {busy
              ? "Проверяем код…"
              : "Наведите камеру на QR-код преподавателя"}
          </Text>
        )}
      </View>
    </View>
  );
}
