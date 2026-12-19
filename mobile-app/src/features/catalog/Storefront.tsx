import { useRef, useState } from "react";
import {
  Animated,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "../auth/controls";
import { money, type Product } from "./types";
import { photo } from "./images";

export const categories = [
  "Purifiers",
  "Dispensers",
  "Pumps",
  "Filters",
  "Spares",
];
type Browse = { products: Product[]; choose: (c: string) => void };
export function Categories({
  products,
  choose,
  selected,
  full = false,
}: Browse & { selected: string; full?: boolean }) {
  const { ui } = useTheme();
  const list = full ? categories : ["All", ...categories];
  const tiles = list.map((c) => {
    const items = products.filter((p) => p.category === c);
    const active = c === selected && !full;
    const item = items[0];
    return (
      <Pressable
        key={c}
        accessibilityRole="button"
        accessibilityLabel={c}
        accessibilityState={{ selected: active }}
        onPress={() => choose(c)}
        style={
          full
            ? [
                ui.card,
                { width: "48%", alignItems: "center", gap: 8, padding: 10 },
              ]
            : { alignItems: "center", gap: 5, minWidth: 60 }
        }
      >
        <View
          style={{
            backgroundColor: active ? ui.action.backgroundColor : "#fff",
            borderWidth: active ? 2 : 1,
            borderColor: active
              ? ui.action.backgroundColor
              : ui.card.borderColor,
            borderRadius: full ? 12 : 28,
            width: full ? "100%" : 54,
            height: full ? 120 : 54,
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          {item ? (
            <View
              style={{
                width: "100%",
                height: "100%",
                borderRadius: full ? 10 : 26,
                backgroundColor: "white",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Image
                source={photo(item.imagePath)}
                resizeMode="contain"
                style={{
                  width: full ? "90%" : "78%",
                  height: full ? "90%" : "78%",
                }}
              />
            </View>
          ) : (
            <Ionicons
              name="apps"
              size={24}
              color={active ? ui.actionText.color : "#086455"}
            />
          )}
        </View>
        <Text
          style={{
            fontSize: full ? 16 : 12,
            fontWeight: active || full ? "800" : "500",
            color: active ? ui.brand.color : ui.title.color,
          }}
        >
          {c}
        </Text>
        {full && <Text style={ui.label}>{items.length} products</Text>}
      </Pressable>
    );
  });
  return full ? (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: 12,
      }}
    >
      {tiles}
    </View>
  ) : (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        gap: 10,
        flexGrow: 1,
        justifyContent: "space-between",
      }}
    >
      {tiles}
    </ScrollView>
  );
}

export function Spotlight({
  products,
  open,
}: {
  products: Product[];
  open: (p: Product) => void;
}) {
  const { ui, dark, motion } = useTheme(),
    [width, measure] = useState(0),
    [page, show] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const offset = useRef(new Animated.Value(0)).current;
  const offers = [
    {
      category: "Purifiers",
      title: "Clean water,\nevery day",
      detail: "KENT Pearl",
    },
    {
      category: "Dispensers",
      title: "Water on tap",
      detail: "Avalon dispensers",
    },
    {
      category: "Filters",
      title: "Time for a\nfresh filter?",
      detail: "Sediment filters",
    },
  ]
    .map((s) => ({
      ...s,
      item: products.find((p) => p.category === s.category),
    }))
    .filter((s) => s.item);
  if (!offers.length) return null;
  return (
    <View
      style={{ gap: 4 }}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (width !== w) {
          offset.setValue(0);
          measure(w);
          show(0);
        }
      }}
    >
      {width > 0 && (
        <Animated.ScrollView
          scrollEventThrottle={16}
          onScroll={
            motion
              ? Animated.event(
                  [{ nativeEvent: { contentOffset: { x: offset } } }],
                  { useNativeDriver: true },
                )
              : undefined
          }
          key={width}
          horizontal
          ref={scroll}
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) =>
            show(Math.round(e.nativeEvent.contentOffset.x / width))
          }
        >
          {offers.map(({ category, title, detail, item }, i) => (
            <Pressable
              key={category}
              accessibilityRole="button"
              accessibilityLabel={
                "View " + item!.name + " for " + money(item!.unitPricePaise)
              }
              onPress={() => open(item!)}
              style={{
                width,
                backgroundColor: ["#0648a6", "#006360", "#453391"][i],
                borderRadius: 14,
                overflow: "hidden",
                flexDirection: "row",
                alignItems: "center",
                minHeight: 162,
                paddingVertical: 14,
                paddingLeft: 17,
              }}
            >
              <View
                style={{
                  position: "absolute",
                  right: -65,
                  width: width * 0.67,
                  height: width * 0.67,
                  borderRadius: width,
                  backgroundColor: ["#1186d4", "#009886", "#7154c7"][i],
                }}
              />
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  right: width * 0.36,
                  top: -56,
                  width: 84,
                  height: 84,
                  borderRadius: 42,
                  borderWidth: 2,
                  borderColor: "#ffffff42",
                }}
              />
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  bottom: -40,
                  left: width * 0.35,
                  width: 98,
                  height: 98,
                  borderRadius: 49,
                  borderWidth: 18,
                  borderColor: "#ffffff12",
                }}
              />
              <View style={{ flex: 1, gap: 5 }}>
                <Text
                  style={{
                    fontSize: 10,
                    letterSpacing: 1.4,
                    fontWeight: "800",
                    textTransform: "uppercase",
                    color: "#ccfaff",
                  }}
                >
                  {detail}
                </Text>
                <Text
                  style={{
                    fontWeight: "800",
                    fontSize: width < 350 ? 21 : 24,
                    lineHeight: 27,
                    color: "#fff",
                    letterSpacing: -0.6,
                  }}
                >
                  {title}
                </Text>
                <Text
                  style={{ fontSize: 15, color: "#fff", fontWeight: "600" }}
                >
                  {money(item!.unitPricePaise)}
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignSelf: "flex-start",
                    alignItems: "center",
                    backgroundColor: "#ffce68",
                    borderRadius: 6,
                    paddingVertical: 6,
                    paddingHorizontal: 11,
                    gap: 5,
                    marginTop: 3,
                  }}
                >
                  <Text
                    style={{
                      color: "#342109",
                      fontWeight: "800",
                      fontSize: 12,
                    }}
                  >
                    Shop now
                  </Text>
                  <Ionicons color="#342109" size={14} name="arrow-forward" />
                </View>
              </View>
              <Animated.View
                style={{
                  transform: motion
                    ? [
                        {
                          scale: offset.interpolate({
                            inputRange: [
                              (i - 1) * width,
                              i * width,
                              (i + 1) * width,
                            ],
                            outputRange: [0.78, 1, 0.78],
                            extrapolate: "clamp",
                          }),
                        },
                      ]
                    : [],
                  width: Math.min(151, width * 0.38),
                  height: Math.min(151, width * 0.38),
                  marginRight: 13,
                  backgroundColor: "#fff",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 100,
                  borderColor: "#abe9fb",
                  borderWidth: 4,
                  overflow: "hidden",
                }}
              >
                <Image
                  resizeMode="contain"
                  style={{ width: "76%", height: "76%" }}
                  source={photo(item!.imagePath)}
                />
              </Animated.View>
            </Pressable>
          ))}
        </Animated.ScrollView>
      )}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "center",
          gap: 5,
          paddingVertical: 3,
        }}
      >
        {offers.map((s, i) => (
          <Pressable
            key={s.category}
            accessibilityLabel={"Show " + s.category}
            accessibilityRole="button"
            hitSlop={5}
            onPress={() => {
              show(i);
              scroll.current?.scrollTo({ x: width * i, animated: motion });
            }}
            style={{
              width: i === page ? 19 : 6,
              height: 6,
              borderRadius: 3,
              backgroundColor:
                i === page ? ui.brand.color : dark ? "#456067" : "#b7d2cf",
            }}
          />
        ))}
      </View>
    </View>
  );
}
