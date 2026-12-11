import { CourseMetaFields } from "@/components/CourseMetaFields";
import { Icon } from "@/components/Icon";
import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { PersonPicker } from "@/components/PersonPicker";
import { Pill } from "@/components/Pill";
import { Screen } from "@/components/Screen";
import { getGroups } from "@/lib/api/admin";
import {
  deleteCourse,
  deleteLesson,
  enrollGroup,
  getCourseDetails,
  getCourseLessons,
  getTeachers,
  unenrollGroup,
  updateCourse,
} from "@/lib/api/adminCourses";
import { getErrorMessage } from "@/lib/errors";
import {
  formatDayMonth,
  formatTime,
  formatWeekday,
  plural,
} from "@/lib/format";
import { CourseRow, Group, LessonWithCourse, Person } from "@/types";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";

// Сколько ближайших пар показывать на экране
const LESSONS_PREVIEW = 8;

export default function CourseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const courseId = Number(id);

  const [course, setCourse] = useState<CourseRow | null>(null);
  const [teachers, setTeachers] = useState<Person[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [lessons, setLessons] = useState<LessonWithCourse[]>([]);

  const [title, setTitle] = useState("");
  const [teacherId, setTeacherId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [credits, setCredits] = useState<number | null>(null);
  const [semesterId, setSemesterId] = useState<number | null>(null);
  const [color, setColor] = useState("#4B3BF0");
  const [showAllLessons, setShowAllLessons] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    Promise.all([
      getCourseDetails(courseId),
      getTeachers(),
      getGroups(),
      getCourseLessons(courseId),
    ])
      .then(([loadedCourse, loadedTeachers, loadedGroups, loadedLessons]) => {
        setCourse(loadedCourse);
        setTeachers(loadedTeachers);
        setGroups(loadedGroups);
        setLessons(loadedLessons);
        setTitle(loadedCourse.title);
        setTeacherId(loadedCourse.teacher_id);
        setCode(loadedCourse.code ?? "");
        setCredits(loadedCourse.credits);
        setColor(loadedCourse.color);
        setSemesterId(loadedCourse.semester_id);
      })
      .catch((e) => setError(getErrorMessage(e)));
  }, [courseId]);

  // При возврате с экрана «Добавить пары» список пар обновится
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!course) {
    return (
      <Screen>
        {error ? <Text className="text-red-600">{error}</Text> : <ActivityIndicator />}
      </Screen>
    );
  }

  const enrolledIds = course.course_groups.map((item) => item.group_id);
  const otherGroups = groups.filter((group) => !enrolledIds.includes(group.id));
  const studentCount = course.students[0]?.count ?? 0;
  const changed =
    title.trim() !== course.title ||
    teacherId !== course.teacher_id ||
    code.trim() !== (course.code ?? "") ||
    credits !== course.credits ||
    color !== course.color ||
    semesterId !== course.semester_id;
  const visibleLessons = showAllLessons ? lessons : lessons.slice(0, LESSONS_PREVIEW);

  // Общая обёртка: выполнить действие, показать ошибку, перезагрузить экран
  async function run(action: () => Promise<unknown>) {
    setError("");
    try {
      await action();
      load();
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }

  async function handleSave() {
    if (!title.trim()) {
      setError("Введите название дисциплины");
      return;
    }
    setSaving(true);
    await run(() => updateCourse(courseId, title.trim(), teacherId, {
        code: code.trim() || null,
        credits,
        color,
        semester_id: semesterId,
      }));
    setSaving(false);
  }

  async function handleDelete() {
    try {
      await deleteCourse(courseId);
      router.back();
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }

  return (
    <Screen>
      <BackButton />
      <Text className="text-ink dark:text-ink-night text-3xl font-extrabold">{course.title}</Text>
      <Pill
        label={`${studentCount} ${plural(studentCount, ["студент", "студента", "студентов"])}`}
        tone="primary"
      />

      {/* Название и преподаватель */}
      <View className="gap-2">
        <Text className="text-muted dark:text-muted-night font-semibold">Название</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          className="bg-card dark:bg-card-night rounded-2xl px-4 py-4 text-ink dark:text-ink-night"
        />
      </View>

      <PersonPicker
        label="Преподаватель"
        people={teachers}
        value={teacherId}
        onChange={setTeacherId}
        emptyHint="Преподавателей пока нет — назначьте роль во вкладке «Пользователи»"
      />

      <CourseMetaFields
        code={code}
        onCode={setCode}
        credits={credits}
        onCredits={setCredits}
        color={color}
        onColor={setColor}
        semesterId={semesterId}
        onSemester={setSemesterId}
      />

      <Button title="Сохранить" onPress={handleSave} loading={saving} disabled={!changed} />

      {error ? <Text className="text-red-600">{error}</Text> : null}

      {/* Группы */}
      <Text className="text-ink dark:text-ink-night text-xl font-extrabold mt-2">Группы</Text>
      <Card className="gap-3">
        {course.course_groups.length === 0 ? (
          <Text className="text-muted dark:text-muted-night">Ни одна группа не записана</Text>
        ) : (
          <View className="flex-row flex-wrap gap-2">
            {course.course_groups.map((item) => (
              <View
                key={item.group_id}
                className="flex-row items-center gap-2 bg-primary dark:bg-primary-night rounded-full pl-4 pr-2 py-2"
              >
                <Text className="text-white font-semibold">{item.groups?.name}</Text>
                <Pressable
                  onPress={() => run(() => unenrollGroup(courseId, item.group_id))}
                  hitSlop={8}
                  className="w-5 h-5 rounded-full bg-white/25 items-center justify-center"
                >
                  <Icon name="close" size={12} className="text-white" />
                </Pressable>
              </View>
            ))}
          </View>
        )}

        {otherGroups.length > 0 ? (
          <View className="gap-2 pt-3 border-t border-line dark:border-line-night">
            <Text className="text-muted dark:text-muted-night text-xs">Записать группу целиком:</Text>
            <View className="flex-row flex-wrap gap-2">
              {otherGroups.map((group) => (
                <Pressable
                  key={group.id}
                  onPress={() => run(() => enrollGroup(courseId, group.id))}
                  className="flex-row items-center gap-1 rounded-full px-3 py-2 bg-primary-soft dark:bg-primary-soft-night"
                >
                  <Icon name="add" size={14} className="text-primary-dark dark:text-primary-dark-night" />
                  <Text className="text-primary-dark dark:text-primary-dark-night font-semibold">{group.name}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </Card>

      {/* Расписание */}
      <View className="flex-row justify-between items-center mt-2">
        <Text className="text-ink dark:text-ink-night text-xl font-extrabold">Расписание</Text>
        <Text className="text-muted dark:text-muted-night">
          {lessons.length} {plural(lessons.length, ["пара", "пары", "пар"])} впереди
        </Text>
      </View>

      {lessons.length === 0 ? (
        <Card>
          <Text className="text-muted dark:text-muted-night text-center">Предстоящих пар нет</Text>
        </Card>
      ) : (
        <Card className="py-1">
          {visibleLessons.map((lesson, index) => {
            const start = new Date(lesson.starts_at);
            return (
              <View
                key={lesson.id}
                className={`flex-row items-center py-3 gap-3 ${
                  index > 0 ? "border-t border-line dark:border-line-night" : ""
                }`}
              >
                <View className="w-12 items-center">
                  <Text className="text-muted dark:text-muted-night text-xs">{formatWeekday(start)}</Text>
                  <Text className="text-ink dark:text-ink-night font-extrabold">{start.getDate()}</Text>
                </View>
                <View className="flex-1">
                  <Text className="text-ink dark:text-ink-night font-semibold">
                    {formatTime(lesson.starts_at)}–{formatTime(lesson.ends_at)} ·{" "}
                    {lesson.lesson_type}
                  </Text>
                  <Text className="text-muted dark:text-muted-night text-xs" numberOfLines={1}>
                    {formatDayMonth(start)} ·{" "}
                    {lesson.format === "online" ? "Онлайн" : lesson.room}
                  </Text>
                </View>
                <Pressable
                  onPress={() => run(() => deleteLesson(lesson.id))}
                  hitSlop={8}
                  className="w-8 h-8 rounded-full bg-bg dark:bg-bg-night items-center justify-center"
                >
                  <Icon name="close" size={16} className="text-muted dark:text-muted-night" />
                </Pressable>
              </View>
            );
          })}
          {lessons.length > LESSONS_PREVIEW ? (
            <Pressable
              onPress={() => setShowAllLessons(!showAllLessons)}
              className="py-3 border-t border-line dark:border-line-night items-center"
            >
              <Text className="text-primary dark:text-primary-night font-semibold">
                {showAllLessons ? "Свернуть" : `Показать все (${lessons.length})`}
              </Text>
            </Pressable>
          ) : null}
        </Card>
      )}

      <Button
        title="Добавить пары"
        variant="secondary"
        onPress={() =>
          router.push({
            pathname: "/lessons/new",
            params: { courseId: String(courseId), title: course.title },
          })
        }
      />

      {/* Удаление — с подтверждением в два шага */}
      {confirmDelete ? (
        <Card className="gap-3">
          <Text className="text-ink dark:text-ink-night">
            Удалить дисциплину «{course.title}»? Вместе с ней удалятся все пары, задания,
            отметки и оценки. Это нельзя отменить.
          </Text>
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Button title="Удалить" variant="danger" onPress={handleDelete} />
            </View>
            <View className="flex-1">
              <Button
                title="Отмена"
                variant="secondary"
                onPress={() => setConfirmDelete(false)}
              />
            </View>
          </View>
        </Card>
      ) : (
        <Button
          title="Удалить дисциплину"
          variant="danger"
          onPress={() => setConfirmDelete(true)}
          className="mt-4"
        />
      )}
    </Screen>
  );
}
