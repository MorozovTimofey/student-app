import { SkeletonList } from "@/components/Skeleton";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Pill } from "@/components/Pill";
import { Screen } from "@/components/Screen";
import { getCourseList } from "@/lib/api/adminCourses";
import { getErrorMessage } from "@/lib/errors";
import { CourseRow } from "@/types";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";

export default function AdminCourses() {
  const [courses, setCourses] = useState<CourseRow[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    return getCourseList()
      .then(setCourses)
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen onRefresh={load}>
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">Дисциплины</Text>

      <View className="flex-row gap-3">
        <View className="flex-1">
          <Button title="Новая дисциплина" onPress={() => router.push("/courses/new")} />
        </View>
        <View className="flex-1">
          <Button title="Семестры" variant="secondary" onPress={() => router.push("/semesters")} />
        </View>
      </View>

      {error ? (
        <ErrorState text={error} onRetry={load} />
      ) : courses === null ? (
        <SkeletonList />
      ) : courses.length === 0 ? (
        <EmptyState title="Дисциплин пока нет" text="Создайте первую дисциплину" />
      ) : (
        <Card className="py-1">
          {courses.map((course, index) => {
            const groupNames = course.course_groups
              .map((item) => item.groups?.name)
              .filter(Boolean)
              .join(", ");
            return (
              <Pressable
                key={course.id}
                onPress={() =>
                  router.push({
                    pathname: "/courses/[id]",
                    params: { id: String(course.id) },
                  })
                }
                className={`flex-row items-center py-3 gap-3 ${
                  index > 0 ? "border-t border-line dark:border-line-night" : ""
                }`}
              >
                <View className="flex-1 gap-1">
                  <Text className="text-ink dark:text-ink-night font-bold">{course.title}</Text>
                  {course.teacher ? (
                    <Text className="text-muted dark:text-muted-night text-xs" numberOfLines={1}>
                      {course.teacher.full_name}
                    </Text>
                  ) : (
                    <Text className="text-orange-700 text-xs">Преподаватель не назначен</Text>
                  )}
                </View>
                <Pill
                  label={groupNames || "Нет групп"}
                  tone={groupNames ? "primary" : "warning"}
                />
                <Icon name="chevron-forward" size={18} className="text-muted dark:text-muted-night" />
              </Pressable>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}
