# Student App 2.0

Мобильное приложение для взаимодействия студентов, преподавателей и эдвайзеров.
Дипломный проект · Морозов Тимофей, ИС242(3) · Университет «Туран», ВШ ИТ.

## Что умеет

| Роль          | Возможности                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------------- |
| Студент       | Расписание, отметка по QR или коду, задания и сдача файлов, оценки и посещаемость, чат, объявления |
| Преподаватель | Отметка в реальном времени, задания и оценивание, журнал с выгрузкой в CSV, объявления дисциплине, чат |
| Эдвайзер      | Сводка по группе, группа риска, карточка студента, объявления группе, чат                        |
| Администратор | Пользователи (в том числе импорт из CSV), группы, дисциплины, расписание с повтором, объявления всем |

Общее для всех: настройки (имя, аватар, пароль, выход на всех устройствах), светлая и тёмная тема.

## Технологии

- **Приложение:** Expo SDK 58, React Native, TypeScript, Expo Router, NativeWind (Tailwind).
- **Сервер:** Supabase — PostgreSQL с RLS, SQL-функции, Storage, Realtime, Edge Functions.

## Запуск

1. `npm install`
2. Файл `.env` с ключами Supabase:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://<проект>.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<публичный ключ>
   ```
3. `npx expo start`

## База данных с нуля

1. Supabase → SQL Editor → выполнить `supabase/schema.sql`.
2. Authentication → Users → создать `teacher@test.kz`, `student1@test.kz`, `student2@test.kz`,
   `advisor@test.kz`, `admin@test.kz` (пароль `Test12345!`).
3. Выполнить `supabase/seed.sql`.
4. Edge Functions → создать `admin-create-user` из `supabase/functions/admin-create-user/index.ts`,
   Verify JWT — выключить.
5. Проверка прав: `supabase/tests/rls_roles_check.sql` — все строки ✅.

Изменения для уже работающей базы — по порядку файлы `supabase/migrations/NNN_*.sql`.

## Сборка APK

```
eas build --platform android --profile preview
```

## Структура

```
src/app/          экраны (маршрут = путь к файлу)
  student/ teacher/ advisor/ admin/   вкладки ролей
  chat/ announcements/ settings.tsx   общие экраны
src/components/   переиспользуемые компоненты
src/lib/          авторизация, тема, API-функции, форматирование
supabase/         схема, миграции, тестовые данные, Edge Function, проверка прав
docs/             решения, безопасность, протокол тестирования, шпаргалка к защите
```

## Документы

- `docs/decisions.md` — почему сделано так, а не иначе
- `docs/security.md` — модель безопасности
- `docs/testing.md` — протоколы тестирования 1.0 и 2.0
- `docs/defense.md` — шпаргалка к защите
