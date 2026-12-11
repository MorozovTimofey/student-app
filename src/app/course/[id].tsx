import { BackButton } from "@/components/BackButton";
import { Chip } from "@/components/Chip";
import { Screen } from "@/components/Screen";
import { SkeletonList } from "@/components/Skeleton";
import { CourseAssignments } from "@/components/course/CourseAssignments";
import { CourseAttendance } from "@/components/course/CourseAttendance";
import { CourseGradebook } from "@/components/course/CourseGradebook";
import { CourseGrades } from "@/components/course/CourseGrades";
import { CourseHome } from "@/components/course/CourseHome";
import { CourseNews } from "@/components/course/CourseNews";
import { CourseSchedule } from "@/components/course/CourseSchedule";
import { getCourseOverview } from "@/lib/api/courses";
import { useAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import { CourseOverview } from "@/types";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";

type Section = "home" | "assignments" | "grades" | "gradebook" | "attendance" | "schedule" | "news";

// Разделы как в меню курса Canvas. Оценки и посещаемость — личные, только студенту;
// ведомость (РК1, РК2, экзамен) — только преподавателю
const SECTIONS: { key: Section; label: string; studentOnly?: boolean; teacherOnly?: boolean }[] = [
  { key: "home", label: "Главная" },
  { key: "assignments", label: "Задания" },
  { key: "grades", label: "Оценки", studentOnly: true },
  { key: "gradebook", label: "Ведомость", teacherOnly: true },
  { key: "attendance", label: "Посещаемость", studentOnly: true },
  { key: "schedule", label: "Расписание" },
  { key: "news", label: "Объявления" },
];

export default function CourseScreen() {
  const { id, section: initial } = useLocalSearchParams<{ id: string; section?: Section }>();
  const courseId = Number(id);
  const { profile } = useAuth();
  const forTeacher = profile?.role === "teacher";

  const [course, setCourse] = useState<CourseOverview | null>(null);
  const [section, setSection] = useState<Section>(initial ?? "home");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    return getCourseOverview(courseId)
      .then(setCourse)
      .catch((e) => setError(getErrorMessage(e)));
  }, [courseId]);

  useEffect(() => {
    load();
  }, [load]);

  const sections = SECTIONS.filter(
    (s) => !(s.studentOnly && forTeacher) && !(s.teacherOnly && !forTeacher),
  );

  return (
    <Screen>
      <BackButton />

      {error ? <Text className="text-red-600">{error}</Text> : null}

      {!course ? (
        <SkeletonList count={2} />
      ) : (
        <>
          {/* Шапка в цвете дисциплины */}
          <View style={{ backgroundColor: course.color }} className="rounded-2xl p-5 gap-1">
            <Text className="text-white/80 text-xs font-bold tracking-wider">
              {course.code ?? "ДИСЦИПЛИНА"}
            </Text>
            <Text className="text-white text-2xl font-extrabold">{course.title}</Text>
            {course.teacher_name ? (
              <Text className="text-white/90">{course.teacher_name}</Text>
            ) : null}
          </View>

          {/* Меню разделов */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            {sections.map((s) => (
              <Chip key={s.key} label={s.label} selected={section === s.key} onPress={() => setSection(s.key)} />
            ))}
          </ScrollView>

          {section === "home" ? (
            <CourseHome course={course} forTeacher={forTeacher} onChanged={load} />
          ) : section === "assignments" ? (
            <CourseAssignments courseId={courseId} forTeacher={forTeacher} />
          ) : section === "grades" ? (
            <CourseGrades courseId={courseId} />
          ) : section === "gradebook" ? (
            <CourseGradebook courseId={courseId} />
          ) : section === "attendance" ? (
            <CourseAttendance courseId={courseId} />
          ) : section === "schedule" ? (
            <CourseSchedule courseId={courseId} />
          ) : (
            <CourseNews courseId={courseId} forTeacher={forTeacher} />
          )}
        </>
      )}
    </Screen>
  );
}
