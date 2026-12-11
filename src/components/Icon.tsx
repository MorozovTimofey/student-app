import { Ionicons } from "@expo/vector-icons";
import { cssInterop } from "nativewind";
import { ComponentProps } from "react";

// Учим иконку понимать className: цвет текста (text-ink dark:text-ink-night, text-muted dark:text-muted-night…) становится
// цветом иконки. Так иконки сами меняют цвет вместе с темой.
cssInterop(Ionicons, {
  className: { target: "style", nativeStyleToProp: { color: true } },
});

type IconProps = Omit<ComponentProps<typeof Ionicons>, "color"> & {
  className?: string;
};

export function Icon({ className = "text-ink dark:text-ink-night", ...props }: IconProps) {
  return <Ionicons className={className} {...props} />;
}
