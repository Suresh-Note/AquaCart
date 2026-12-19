import { useRef } from "react";
import { useTheme } from "./Theme";
export { useTheme };
import {
  Pressable,
  Animated,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
export function Action({
  title,
  onPress,
  disabled = false,
  secondary = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  const { ui, motion } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;
  function animate(toValue: number) {
    if (!motion) {
      scale.setValue(1);
      return;
    }
    Animated.spring(scale, {
      toValue,
      speed: 36,
      bounciness: 4,
      useNativeDriver: true,
    }).start();
  }
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPressIn={() => animate(0.96)}
        onPressOut={() => animate(1)}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={[
          ui.action,
          secondary && ui.secondary,
          disabled && { opacity: 0.55 },
        ]}
      >
        <Text style={[ui.actionText, secondary && ui.secondaryText]}>
          {title}
        </Text>
      </Pressable>
    </Animated.View>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { ui, dark } = useTheme();
  return (
    <View style={{ gap: 5 }}>
      <Text style={ui.label}>{label}</Text>
      <TextInput
        keyboardAppearance={dark ? "dark" : "light"}
        placeholderTextColor={ui.label.color}
        accessibilityLabel={label}
        {...props}
        style={ui.input}
      />
    </View>
  );
}
