import { getUnreadTotal } from "@/lib/api/chat";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";

type UnreadState = {
  total: number; // всего непрочитанных сообщений
  refresh: () => void;
};

const UnreadContext = createContext<UnreadState>({ total: 0, refresh: () => {} });

// Один на всё приложение счётчик непрочитанных — для значка на вкладке «Чат».
// Обновляется сам: при новом сообщении и когда я что-то прочитал.
export function UnreadProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const [total, setTotal] = useState(0);
  const userId = profile?.id;

  const refresh = useCallback(() => {
    if (!userId) return;
    getUnreadTotal()
      .then(setTotal)
      .catch(() => {});
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setTotal(0);
      return;
    }
    refresh();

    // Realtime присылает только те строки, которые мне разрешено видеть по RLS
    const channel = supabase
      .channel(`unread-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, refresh)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "conversation_members",
          filter: `user_id=eq.${userId}`,
        },
        refresh,
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  return (
    <UnreadContext.Provider value={{ total, refresh }}>{children}</UnreadContext.Provider>
  );
}

export function useUnread() {
  return useContext(UnreadContext);
}
