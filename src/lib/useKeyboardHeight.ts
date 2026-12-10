import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

// Высота открытой клавиатуры (0 — закрыта).
// На Android с «edge-to-edge» окно под клавиатуру не сжимается, поэтому
// место под поле ввода освобождаем сами — отступом снизу на высоту клавиатуры.
export function useKeyboardHeight() {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener(hideEvent, () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return Platform.OS === "web" ? 0 : height;
}
