import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  Keyboard,
  ScrollView,
  TextInput,
  View,
  type ScrollViewProps,
} from "react-native";
import { useTheme } from "../features/auth/Theme";

const FocusContext = createContext<(node: TextInput | null) => void>(() => {});
export const useFormFocus = () => useContext(FocusContext);

// Some Android windows resize on keyboard open. Others draw under the keyboard.
// Only reserve the portion of this scroll area actually covered by the keyboard.
export function FormScroll({
  scrollRef,
  ...props
}: ScrollViewProps & { scrollRef?: RefObject<ScrollView | null> }) {
  const frame = useRef<View>(null),
    local = useRef<ScrollView>(null),
    scroll = scrollRef ?? local;
  const field = useRef<TextInput | null>(null),
    offset = useRef(0),
    [inset, setInset] = useState(0);
  const { motion } = useTheme();
  const reveal = useCallback(() => {
    const node = field.current;
    if (!node?.isFocused()) return;
    frame.current?.measureInWindow((_x, y, _w, height) => {
      const keyboardY = Keyboard.metrics()?.screenY ?? Infinity;
      const bottom = Math.min(y + height, keyboardY) - 24;
      node.measureInWindow((_left, top, _width, h) => {
        if (!node.isFocused() || !h || bottom <= y) return;
        const extra =
          top + h > bottom ? top + h - bottom : Math.min(0, top - y - 30);
        if (Math.abs(extra) > 1)
          scroll.current?.scrollTo({
            y: Math.max(0, offset.current + extra),
            animated: motion,
          });
      });
    });
  }, [motion, scroll]);
  const adjust = useCallback(() => {
    frame.current?.measureInWindow((_x, y, _w, h) => {
      const cover = Math.max(
        0,
        y + h - (Keyboard.metrics()?.screenY ?? Infinity),
      );
      setInset(Math.ceil(cover));
    });
  }, []);
  useEffect(() => {
    const open = Keyboard.addListener("keyboardDidShow", adjust);
    const close = Keyboard.addListener("keyboardDidHide", () => setInset(0));
    return () => {
      open.remove();
      close.remove();
    };
  }, [adjust]);
  const focus = useCallback(
    (node: TextInput | null) => {
      field.current = node;
      if (node) {
        adjust();
        requestAnimationFrame(reveal);
      }
    },
    [adjust, reveal],
  );
  return (
    <FocusContext.Provider value={focus}>
      <View
        ref={frame}
        collapsable={false}
        onLayout={adjust}
        style={{ flex: 1, paddingBottom: inset }}
      >
        <ScrollView
          {...props}
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onScroll={(e) => {
            offset.current = e.nativeEvent.contentOffset.y;
            props.onScroll?.(e);
          }}
          onLayout={(e) => {
            props.onLayout?.(e);
            requestAnimationFrame(reveal);
          }}
          onContentSizeChange={(w, h) => {
            props.onContentSizeChange?.(w, h);
            requestAnimationFrame(reveal);
          }}
        />
      </View>
    </FocusContext.Provider>
  );
}
