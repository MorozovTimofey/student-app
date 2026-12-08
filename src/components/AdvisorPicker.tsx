import { PersonPicker } from "@/components/PersonPicker";
import { Person } from "@/types";

type AdvisorPickerProps = {
  advisors: Person[];
  value: string | null;
  onChange: (advisorId: string | null) => void;
};

// Выбор куратора группы из эдвайзеров
export function AdvisorPicker({ advisors, value, onChange }: AdvisorPickerProps) {
  return (
    <PersonPicker
      label="Куратор (эдвайзер)"
      people={advisors}
      value={value}
      onChange={onChange}
      emptyHint="Эдвайзеров пока нет — назначьте роль «Эдвайзер» во вкладке «Пользователи»"
    />
  );
}
