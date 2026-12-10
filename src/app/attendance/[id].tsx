import { AttendanceRoster } from "@/components/AttendanceRoster";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Screen } from "@/components/Screen";
import { closeAttendance, refreshAttendanceCode } from "@/lib/api/attendance";
import { AttendanceSession } from "@/types";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { useTheme } from "@/lib/theme";

const CODE_LIFETIME = 30; // секунд между сменами кода

export default function AttendanceScreen() {
  const { id, format } = useLocalSearchParams<{ id: string; format: string }>();
  const sessionId = Number(id);
  const { colors } = useTheme();

  const [session, setSession] = useState<AttendanceSession | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(CODE_LIFETIME);
  const [closing, setClosing] = useState(false);
  const progress = useRef(new Animated.Value(1)).current;

  // Идёт ли сейчас запрос нового кода — чтобы не отправить два подряд
  const refreshing = useRef(false);

  const refresh = useCallback(() => {
    if (refreshing.current) return;
    refreshing.current = true;
    refreshAttendanceCode(sessionId)
      .then((s) => {
        setSession(s);
        setSecondsLeft(CODE_LIFETIME);
      })
      .catch((e) => console.log("Ошибка:", e.message))
      .finally(() => {
        refreshing.current = false;
      });
  }, [sessionId]);

  // 1. Первый код — при открытии экрана
  useEffect(() => {
    refresh();
  }, [refresh]);

  // 2. Тикаем каждую секунду
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((s) => s - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Счётчик дошёл до нуля — ровно один новый код.
  // Раньше эффект срабатывал ещё раз, когда счётчик возвращался к 30,
  // и код менялся дважды подряд
  useEffect(() => {
    if (secondsLeft === 0) refresh();
  }, [secondsLeft, refresh]);

  // 3. Плавно уменьшаем полосу каждый раз, когда пришёл новый код
  useEffect(() => {
    if (!session) return;

    progress.setValue(1);
    const animation = Animated.timing(progress, {
      toValue: 0,
      duration: CODE_LIFETIME * 1000,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    animation.start();

    return () => animation.stop();
  }, [session?.code]);

  async function handleClose() {
    setClosing(true);
    try {
      await closeAttendance(sessionId);
      router.back();
    } catch (e) {
      console.log("Ошибка:", e);
    } finally {
      setClosing(false);
    }
  }

  if (!session) {
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  }

  const width = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <Screen>
      <Text className="text-ink dark:text-ink-night text-2xl font-extrabold">Отметка на паре</Text>
      <Text className="text-muted dark:text-muted-night">Покажите код студентам</Text>

      <Card className="items-center py-8 gap-4">
        <QRCode value={`student-app:${session.code}`} size={240} quietZone={12} />

        {format === "online" ? (
          <View className="items-center gap-1">
            <Text className="text-muted dark:text-muted-night">Или введите код</Text>
            <Text className="text-ink dark:text-ink-night text-5xl font-extrabold tracking-widest">
              {session.short_code}
            </Text>
          </View>
        ) : null}
        <Text className="text-ink dark:text-ink-night font-bold text-center">
          Код обновится через {Math.max(secondsLeft, 0)} с
        </Text>
      </Card>

      <View className="h-2 rounded-full bg-line dark:bg-line-night overflow-hidden">
        <Animated.View
          style={{
            width,
            height: 8,
            borderRadius: 999,
            backgroundColor: colors.primary,
          }}
        />
      </View>

      <Button
        title="Завершить отметку"
        variant="secondary"
        onPress={handleClose}
        loading={closing}
      />

      <AttendanceRoster lessonId={session.lesson_id} />
    </Screen>
  );
}
