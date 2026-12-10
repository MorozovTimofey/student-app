import { Profile } from "@/types";
import { Session } from "@supabase/supabase-js";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { AppState } from "react-native";
import { supabase } from "./supabase";

type AuthState = {
  session: Session | null | undefined;
  profile: Profile | null;
  loading: boolean;
  refreshProfile: () => Promise<void>; // перечитать профиль после изменений в настройках
};

const AuthContext = createContext<AuthState>({
  session: undefined,
  profile: null,
  loading: true,
  refreshProfile: async () => {},
});

const PROFILE_FIELDS =
  // groups!profiles_group_id_fkey — между profiles и groups две связи
  // (группа студента и куратор группы), поэтому называем нужную явно
  "id, full_name, role, group_id, avatar_path, groups!profiles_group_id_fkey(name)";

export function AuthProvider({ children }: { children: ReactNode }) {
  // undefined — ещё не знаем, null — не вошёл, Session — вошёл
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null>(null);
  const userId = session?.user.id;

  // 1. Следим за входом и выходом
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // 2. Загрузка профиля текущего пользователя
  const refreshProfile = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase
      .from("profiles")
      .select(PROFILE_FIELDS)
      .eq("id", userId)
      .single();
    if (error) console.log("Профиль:", error.message);
    else setProfile(data as unknown as Profile);
  }, [userId]);

  // 3. Сессию могли закрыть с другого устройства («Выйти на всех устройствах»).
  //    Токен на этом телефоне ещё живёт до часа, поэтому спрашиваем сервер сами:
  //    при возвращении в приложение и раз в минуту. Сервер ответил «сессии нет» — выходим.
  useEffect(() => {
    if (!userId) return;

    async function check() {
      const { error } = await supabase.auth.getUser();
      // 401/403 — сессия отозвана; ошибки сети (нет статуса) не считаем
      if (error && (error.status === 401 || error.status === 403)) {
        await supabase.auth.signOut({ scope: "local" });
      }
    }

    const timer = setInterval(check, 60_000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [userId]);

  // 4. Когда пользователь сменился — загружаем его профиль
  useEffect(() => {
    setProfile(null);
    refreshProfile();
  }, [refreshProfile]);

  const loading = session === undefined || (session !== null && profile === null);

  return (
    <AuthContext.Provider value={{ session, profile, loading, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

export async function signOut() {
  await supabase.auth.signOut();
}

// Выйти на всех устройствах: все сессии пользователя становятся недействительными
export async function signOutEverywhere() {
  await supabase.auth.signOut({ scope: "global" });
}
