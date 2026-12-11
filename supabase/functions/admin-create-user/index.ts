// Edge Function: администратор создаёт пользователя.
// Работает на сервере Supabase, поэтому ей можно доверить секретный ключ
// (service role). В приложение этот ключ не попадает никогда.
import { createClient } from "npm:@supabase/supabase-js@2";

const ROLES = ["student", "teacher", "advisor", "admin"];

// Разрешаем вызов из браузера (администратор работает в веб-версии)
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  // Браузер перед настоящим запросом спрашивает «можно?» — отвечаем «да»
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // 1. Кто вызывает? Клиент от имени вызывающего — с его токеном
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ error: "Нужно войти в систему" }, 401);
    }
    const callerClient = createClient(url, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // 2. Это администратор? Проверяет функция is_admin() в базе
    const { data: isAdmin, error: roleError } = await callerClient.rpc("is_admin");
    if (roleError || !isAdmin) {
      return json({ error: "Только администратор может создавать пользователей" }, 403);
    }

    // 3. Проверяем данные формы
    const { email, password, full_name, role, group_id } = await req.json();

    if (!email || !String(email).includes("@")) {
      return json({ error: "Введите корректную почту" }, 400);
    }
    if (!password || String(password).length < 8) {
      return json({ error: "Пароль — не короче 8 символов" }, 400);
    }
    if (!full_name || !String(full_name).trim()) {
      return json({ error: "Введите ФИО" }, 400);
    }
    if (!ROLES.includes(role)) {
      return json({ error: "Неизвестная роль" }, 400);
    }

    // 4. Создаём аккаунт — это может только секретный ключ
    const admin = createClient(url, serviceKey);
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: String(email).trim().toLowerCase(),
      password: String(password),
      email_confirm: true, // почта сразу подтверждена — письмо не нужно
    });
    if (createError) {
      const message = createError.message.includes("already")
        ? "Пользователь с такой почтой уже есть"
        : createError.message;
      return json({ error: message }, 400);
    }

    // 5. Профиль уже создал триггер handle_new_user — дописываем имя, роль, группу
    const { error: updateError } = await admin
      .from("profiles")
      .update({
        full_name: String(full_name).trim(),
        role,
        group_id: role === "student" ? (group_id ?? null) : null,
      })
      .eq("id", created.user.id);

    if (updateError) {
      // Не получилось — удаляем аккаунт, чтобы не осталось «полупользователя»
      await admin.auth.admin.deleteUser(created.user.id);
      return json({ error: updateError.message }, 500);
    }

    return json({ id: created.user.id });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
