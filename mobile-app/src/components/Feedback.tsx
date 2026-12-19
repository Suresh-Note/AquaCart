import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing } from "react-native";
import { useTheme } from "../features/auth/Theme";

// Only animate a change the shopper initiated. Avoid pulsing every icon on first render.
export function Pop({
  value,
  children,
}: {
  value: number | boolean;
  children: ReactNode;
}) {
  const previous = useRef(value);
  const scale = useRef(new Animated.Value(1)).current;
  const { motion } = useTheme();
  useEffect(() => {
    const changed = previous.current !== value;
    previous.current = value;
    scale.setValue(1);
    if (!changed || !motion || !value) return;
    const effect = Animated.sequence([
      Animated.timing(scale, {
        toValue: 1.22,
        duration: 115,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 5,
        tension: 170,
        useNativeDriver: true,
      }),
    ]);
    effect.start();
    return () => effect.stop();
  }, [motion, value, scale]);
  return (
    <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>
  );
}

export function ScreenTransition({
  page,
  children,
}: {
  page: string;
  children: ReactNode;
}) {
  const { motion } = useTheme();
  const progress = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!motion) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const effect = Animated.timing(progress, {
      toValue: 1,
      duration: 210,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    effect.start();
    return () => effect.stop();
  }, [page, motion, progress]);
  return (
    <Animated.View
      style={{
        flex: 1,
        opacity: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0.55, 1],
        }),
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [10, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}
