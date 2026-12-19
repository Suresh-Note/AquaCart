import { useRef, useState } from "react";
import {
  Image,
  Modal,
  PanResponder,
  Pressable,
  Text,
  View,
  type GestureResponderEvent,
  type ImageSourcePropType,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../auth/controls";

type Photo = { name: string; source: ImageSourcePropType };
const initial = { scale: 1, x: 0, y: 0 };

function fingers(event: GestureResponderEvent) {
  const touches = event.nativeEvent.touches;
  const a = touches[0] ?? event.nativeEvent;
  const b = touches[1] ?? a;
  return {
    count: touches.length,
    x: (a.pageX + b.pageX) / 2,
    y: (a.pageY + b.pageY) / 2,
    distance: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY),
  };
}

function Viewer({ name, source, close }: Photo & { close: () => void }) {
  const [view, setView] = useState(initial);
  const current = useRef(initial);
  const lastTap = useRef(0);
  const size = useRef({ width: 0, height: 0 });
  const start = useRef({ count: 0, x: 0, y: 0, distance: 0, view: initial });
  function update(scale: number, x: number, y: number) {
    scale = Math.min(4, Math.max(1, scale));
    const clamp = (value: number, span: number) => {
      const limit = (span * (scale - 1)) / 2;
      return Math.max(-limit, Math.min(limit, value));
    };
    current.current = {
      scale,
      x: clamp(x, size.current.width),
      y: clamp(y, size.current.height),
    };
    setView(current.current);
  }
  function capture(event: GestureResponderEvent) {
    start.current = { ...fingers(event), view: current.current };
  }
  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: capture,
      onPanResponderRelease: (event, gesture) => {
        if (
          gesture.numberActiveTouches ||
          Math.hypot(gesture.dx, gesture.dy) > 8 ||
          start.current.count !== 1
        ) {
          lastTap.current = 0;
          return;
        }
        const now = Date.now();
        if (now - lastTap.current < 300) {
          const { locationX, locationY } = event.nativeEvent;
          if (current.current.scale > 1) update(1, 0, 0);
          else
            update(
              2,
              size.current.width / 2 - locationX,
              size.current.height / 2 - locationY,
            );
          lastTap.current = 0;
        } else lastTap.current = now;
      },
      onPanResponderMove: (event) => {
        const from = start.current,
          to = fingers(event);
        if (from.count !== to.count) return capture(event);
        const ratio = from.distance > 0 ? to.distance / from.distance : 1;
        update(
          from.view.scale * ratio,
          from.view.x + to.x - from.x,
          from.view.y + to.y - from.y,
        );
      },
    }),
  ).current;

  const tool = (label: string, title: string, onPress: () => void) => (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minWidth: 48,
        minHeight: 48,
        paddingHorizontal: 14,
        justifyContent: "center",
        alignItems: "center",
        borderRadius: 24,
        backgroundColor: pressed ? "#277a71" : "#223e47",
      })}
    >
      <Text style={{ fontSize: 17, fontWeight: "600", color: "#fff" }}>
        {title}
      </Text>
    </Pressable>
  );
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: "#06151c", padding: 16, gap: 18 }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text
          style={{ flex: 1, color: "white", fontSize: 18, fontWeight: "600" }}
        >
          {name}
        </Text>
        {tool("Close product image", "Close", close)}
      </View>
      <View
        style={{
          flex: 1,
          overflow: "hidden",
          borderRadius: 18,
          backgroundColor: "white",
        }}
        onLayout={(e) => {
          size.current = e.nativeEvent.layout;
        }}
        {...responder.panHandlers}
      >
        <View pointerEvents="none" style={{ flex: 1 }}>
          <Image
            source={source}
            accessibilityLabel={name}
            resizeMode="contain"
            style={{
              width: "100%",
              height: "100%",
              transform: [
                { translateX: view.x },
                { translateY: view.y },
                { scale: view.scale },
              ],
            }}
          />
        </View>
      </View>
      <Text style={{ color: "#c0d9d6", textAlign: "center" }}>
        Pinch or double-tap to zoom · Drag to move
      </Text>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 14 }}>
        {tool("Zoom out", "−", () => update(view.scale - 0.5, view.x, view.y))}
        {tool("Reset zoom", Math.round(view.scale * 100) + "% · Reset", () =>
          update(1, 0, 0),
        )}
        {tool("Zoom in", "+", () => update(view.scale + 0.5, view.x, view.y))}
      </View>
    </SafeAreaView>
  );
}

export default function ProductPhoto({ name, source }: Photo) {
  const [open, setOpen] = useState(false);
  const { motion } = useTheme();
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Zoom in on " + name}
        onPress={() => setOpen(true)}
        style={{
          backgroundColor: "#fff",
          borderRadius: 14,
          overflow: "hidden",
        }}
      >
        <Image
          source={source}
          resizeMode="contain"
          style={{ width: "100%", height: 238 }}
        />
        <Text
          style={{
            position: "absolute",
            bottom: 10,
            right: 10,
            paddingHorizontal: 12,
            paddingVertical: 8,
            color: "#fff",
            backgroundColor: "#0c343dec",
            borderRadius: 18,
            fontWeight: "600",
          }}
        >
          ＋ Zoom
        </Text>
      </Pressable>
      {open && (
        <Modal
          visible
          animationType={motion ? "fade" : "none"}
          onRequestClose={() => setOpen(false)}
        >
          <Viewer name={name} source={source} close={() => setOpen(false)} />
        </Modal>
      )}
    </>
  );
}
