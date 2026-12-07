// Превращает техническую ошибку в понятный текст
export function getErrorMessage(e: unknown) {
  const message = (e as { message?: string } | null)?.message ?? "";

  if (
    message.includes("Network request failed") ||
    message.includes("Failed to fetch")
  ) {
    return "Нет соединения с интернетом";
  }
  if (message.includes("JWT expired")) {
    return "Сессия истекла. Войдите снова";
  }
  return message || "Что-то пошло не так";
}
