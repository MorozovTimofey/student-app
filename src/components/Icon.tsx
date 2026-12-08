import { Ionicons } from "@expo/vector-icons";
import { cssInterop } from "nativewind";
import { ComponentProps } from "react";

// Учим иконку понимать className: цвет текста (text-ink, text-muted…) становится
// цветом иконки. Так иконки сами меняют цвет вместе с темой.
cssInterop(Ionicons, {
  className: { target: "style", nativeStyleToProp: { color: true } },
});

type IconProps = Omit<ComponentProps<typeof Ionicons>, "color"> & {
  className?: string;
};

export function Icon({ className = "text-ink", ...props }: IconProps) {
  return <Ionicons className={className} {...props} />;
}
