import { useEffect, useRef, type ReactNode } from "react";
import { Animated } from "react-native";
import { useTheme } from "../features/auth/Theme";

export function Reveal({ children }: { children: ReactNode }) {
  const { motion } = useTheme();
  const opacity = useRef(new Animated.Value(motion ? 0 : 1)).current;
  useEffect(() => {
    if (!motion) {
      opacity.setValue(1);
      return;
    }
    const entry = Animated.timing(opacity, {
      toValue: 1,
      duration: 230,
      useNativeDriver: true,
    });
    entry.start();
    return () => entry.stop();
  }, [motion, opacity]);
  const translateY = opacity.interpolate({
    inputRange: [0, 1],
    outputRange: [14, 0],
  });
  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}
