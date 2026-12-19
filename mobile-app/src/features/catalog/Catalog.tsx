import ProductPhoto from "./ProductPhoto";
import { Reveal } from "../../components/Reveal";
import { useState } from "react";
import { Image, Modal, ScrollView, Pressable, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Action, Field, useTheme } from "../auth/controls";
import { money, type Product } from "./types";
import { photo } from "./images";
const categories = [
  "All",
  "Purifiers",
  "Dispensers",
  "Pumps",
  "Filters",
  "Spares",
];
export default function Catalog({
  cart,
  products,
  wholesale,
  add,
  locked,
}: {
  cart: Record<string, number>;
  products: Product[];
  wholesale: boolean;
  add: (p: Product, qty: number) => void;
  locked: boolean;
}) {
  const { ui, motion } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const singleColumn = width < 330 || fontScale > 1.35;
  const [category, select] = useState("Purifiers"),
    [search, setSearch] = useState(""),
    [id, detail] = useState(""),
    [qty, setQty] = useState("1"),
    [count, setCount] = useState(12);
  const product = products.find((p) => p.id === id);
  const filtered = products.filter(
    (p) =>
      (category === "All" || category === p.category) &&
      p.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const remaining = product
    ? Math.max(0, product.maxQuantity - (cart[product.id] ?? 0))
    : 0;
  const valid =
    /^\d+$/.test(qty) && Number(qty) > 0 && Number(qty) <= remaining;
  const sheet = product && (
    <Modal
      visible
      onRequestClose={() => detail("")}
      animationType={motion ? "slide" : "none"}
    >
      <SafeAreaView style={ui.screen}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={ui.page}
        >
          <View style={ui.card}>
            <Action
              title="Back to catalog"
              secondary
              onPress={() => detail("")}
            />
            <ProductPhoto
              name={product.name}
              source={photo(product.imagePath)}
            />
            <Text style={ui.label}>{product.category}</Text>
            <Text style={ui.title}>{product.name}</Text>
            <Text style={ui.body}>{product.description}</Text>
            <Text
              style={[ui.body, { fontWeight: "700", color: ui.brand.color }]}
            >
              {money(product.unitPricePaise)} per unit ·{" "}
              {wholesale ? "Wholesale" : "Retail"}
            </Text>
            {remaining > 0 ? (
              <>
                <Field
                  label={`Quantity (1–${remaining})`}
                  value={qty}
                  onChangeText={setQty}
                  selectTextOnFocus
                  keyboardType="number-pad"
                />
                <View style={ui.row}>
                  {(wholesale ? [1, 5, 10, 25] : [1, 2, 3])
                    .filter((n) => n <= remaining)
                    .map((n) => (
                      <Pressable
                        key={n}
                        accessibilityRole="button"
                        accessibilityLabel={n + " units"}
                        accessibilityState={{ selected: qty === String(n) }}
                        onPress={() => setQty(String(n))}
                        style={[
                          ui.iconButton,
                          qty === String(n) ? ui.action : ui.secondary,
                        ]}
                      >
                        <Text
                          style={[
                            ui.actionText,
                            qty !== String(n) && ui.secondaryText,
                          ]}
                        >
                          {n}
                        </Text>
                      </Pressable>
                    ))}
                </View>
              </>
            ) : (
              <Text style={ui.body}>
                Your cart already has the maximum quantity.
              </Text>
            )}
            <Action
              title={
                valid
                  ? "Add to cart · " +
                    money(product.unitPricePaise * Number(qty))
                  : "Add to cart"
              }
              disabled={locked || !valid}
              onPress={() => add(product, Number(qty))}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
  return (
    <>
      {sheet}
      <View
        style={[ui.row, { justifyContent: "space-between", flexWrap: "wrap" }]}
      >
        <Text style={ui.title}>
          {wholesale ? "Wholesale store" : "Water care"}
        </Text>
        <View
          style={[
            ui.row,
            ui.secondary,
            {
              paddingHorizontal: 10,
              paddingVertical: 7,
              borderRadius: 20,
              gap: 5,
            },
          ]}
        >
          <Ionicons
            name={wholesale ? "storefront-outline" : "pricetag-outline"}
            size={15}
            color={ui.brand.color}
          />
          <Text style={[ui.eyebrow, { letterSpacing: 0.5 }]}>
            {wholesale ? "Wholesale" : "Retail"} prices
          </Text>
        </View>
      </View>
      <Field
        label="Search products"
        placeholder="Search by product or brand"
        returnKeyType="search"
        value={search}
        onChangeText={(v) => {
          setSearch(v);
          select("All");
          setCount(12);
        }}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 7 }}
      >
        {categories.map((c) => (
          <Pressable
            key={c}
            accessibilityRole="button"
            accessibilityState={{ selected: c === category }}
            onPress={() => {
              select(c);
              setCount(12);
            }}
            style={{
              borderRadius: 22,
              minHeight: 44,
              justifyContent: "center",
              paddingHorizontal: 13,
              paddingVertical: 9,
              backgroundColor:
                c === category
                  ? ui.action.backgroundColor
                  : ui.secondary.backgroundColor,
            }}
          >
            <Text
              style={{
                color: c === category ? ui.actionText.color : ui.brand.color,
              }}
            >
              {c}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <Text style={ui.label} accessibilityLiveRegion="polite">
        {filtered.length} {filtered.length === 1 ? "product" : "products"} ·{" "}
        {category === "All" ? "All categories" : category}
      </Text>
      <Reveal key={category}>
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: "space-between",
            rowGap: 12,
          }}
        >
          {filtered.slice(0, count).map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel={p.name + ", " + money(p.unitPricePaise)}
              onPress={() => {
                detail(p.id);
                setQty(
                  String(
                    Math.max(
                      1,
                      Math.min(
                        wholesale ? 5 : 1,
                        p.maxQuantity - (cart[p.id] ?? 0),
                      ),
                    ),
                  ),
                );
              }}
              style={({ pressed }) => ({
                opacity: pressed ? 0.8 : 1,
                width: singleColumn ? "100%" : "48.5%",
                overflow: "hidden",
                backgroundColor: ui.card.backgroundColor,
                borderRadius: 17,
                padding: 10,
                gap: 5,
                borderWidth: 1,
                borderColor: ui.card.borderColor,
              })}
            >
              {/* Size the frame independently of each bundled photo's native dimensions. */}
              <View
                style={{
                  width: "100%",
                  aspectRatio: singleColumn ? 1.45 : 1,
                  maxHeight: 260,
                  overflow: "hidden",
                  borderRadius: 9,
                  backgroundColor: "#fff",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Image
                  resizeMode="contain"
                  source={photo(p.imagePath)}
                  style={{ width: "96%", height: "96%" }}
                />
              </View>
              <Text style={[ui.eyebrow, { marginTop: 5 }]}>{p.category}</Text>
              <Text
                numberOfLines={singleColumn ? 3 : 2}
                ellipsizeMode="tail"
                style={{
                  flexGrow: 1,
                  minHeight: 40,
                  fontSize: 15,
                  lineHeight: 20,
                  fontWeight: "600",
                  color: ui.title.color,
                }}
              >
                {p.name}
              </Text>
              <View
                style={[
                  ui.row,
                  { gap: 4, justifyContent: "space-between", marginTop: 5 },
                ]}
              >
                <Text
                  style={[
                    ui.body,
                    { flexShrink: 1, color: ui.brand.color, fontSize: 17, fontWeight: "800" },
                  ]}
                >
                  {money(p.unitPricePaise)}
                </Text>
                <Ionicons
                  name="arrow-forward-circle"
                  size={25}
                  color={ui.brand.color}
                />
              </View>
            </Pressable>
          ))}
        </View>
      </Reveal>
      {!filtered.length && (
        <View style={ui.card}>
          <Text style={ui.body}>No products match this search.</Text>
          <Action
            title="Clear filters"
            secondary
            onPress={() => {
              setSearch("");
              select("All");
              setCount(12);
            }}
          />
        </View>
      )}
      {count < filtered.length && (
        <Action
          secondary
          title="Show more products"
          onPress={() => setCount((n) => n + 12)}
        />
      )}
    </>
  );
}
