import { Role } from "@/types";

// Название роли для интерфейса
export const ROLE_NAMES: Record<Role, string> = {
  student: "Студент",
  teacher: "Преподаватель",
  advisor: "Эдвайзер",
  admin: "Администратор",
};

// Куда вести пользователя после входа
export const ROLE_HOME = {
  student: "/student",
  teacher: "/teacher",
  advisor: "/advisor",
  admin: "/admin",
} as const;

// Порядок ролей в фильтрах и формах
export const ROLES: Role[] = ["student", "teacher", "advisor", "admin"];

// Цвет метки роли
export const ROLE_TONES = {
  student: "neutral",
  teacher: "primary",
  advisor: "accent",
  admin: "warning",
} as const;
