import { useFormFocus } from "../../components/FormScroll";
import { useRef, useState } from "react";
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
  const { ui, dark, fontsReady } = useTheme();
  const [focused, highlight] = useState(false);
  const report = useFormFocus();
  const field = useRef<TextInput>(null);
  return (
    <View style={{ gap: 5 }}>
      <Text
        onPress={() => field.current?.focus()}
        style={[
          ui.label,
          {
            fontFamily: fontsReady ? "Inter_500Medium" : undefined,
            fontWeight: fontsReady ? "normal" : "600",
            color: focused ? ui.ocean.color : ui.title.color,
          },
        ]}
      >
        {label}
      </Text>
      <TextInput
        keyboardAppearance={dark ? "dark" : "light"}
        placeholderTextColor={ui.label.color}
        accessibilityLabel={label}
        {...props}
        ref={field}
        selectionColor={dark ? "#66c9ee70" : "#84cef580"}
        cursorColor={ui.ocean.color}
        underlineColorAndroid="transparent"
        onFocus={(event) => {
          highlight(true);
          report(field.current);
          props.onFocus?.(event);
        }}
        onBlur={(event) => {
          highlight(false);
          report(null);
          props.onBlur?.(event);
        }}
        style={[
          ui.input,
          { fontFamily: fontsReady ? "Inter_500Medium" : "sans-serif-medium" },
          props.multiline && {
            minHeight: 76,
            maxHeight: 132,
            textAlignVertical: "top",
          },
          focused && {
            borderColor: ui.ocean.color,
            borderWidth: 2,
            backgroundColor: dark ? "#092039" : "#f4faff",
          },
          label === "Password" && { paddingRight: 48 },
        ]}
      />
    </View>
  );
}
