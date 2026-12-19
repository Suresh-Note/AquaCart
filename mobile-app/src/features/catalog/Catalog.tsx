import ProductPhoto from "./ProductPhoto";
import { Reveal } from "../../components/Reveal";
import { useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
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
  products,
  wholesale,
  add,
  locked,
}: {
  products: Product[];
  wholesale: boolean;
  add: (p: Product, qty: number) => void;
  locked: boolean;
}) {
  const { ui } = useTheme();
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
  if (product)
    return (
      <Reveal key={product.id}>
        <View style={ui.card}>
          <Action
            title="Back to catalog"
            secondary
            onPress={() => detail("")}
          />
          <ProductPhoto name={product.name} source={photo(product.imagePath)} />
          <Text style={ui.label}>{product.category}</Text>
          <Text style={ui.title}>{product.name}</Text>
          <Text style={ui.body}>{product.description}</Text>
          <Text style={ui.body}>
            {money(product.unitPricePaise)} per unit ·{" "}
            {wholesale ? "Wholesale" : "Retail"}
          </Text>
          <Field
            label={`Quantity (1–${product.maxQuantity})`}
            value={qty}
            onChangeText={setQty}
            keyboardType="number-pad"
          />
          <Action
            title="Add to cart"
            disabled={
              locked ||
              !/^\d+$/.test(qty) ||
              Number(qty) < 1 ||
              Number(qty) > product.maxQuantity
            }
            onPress={() => add(product, Number(qty))}
          />
        </View>
      </Reveal>
    );
  return (
    <>
      <Field
        label="Search products"
        value={search}
        onChangeText={(v) => {
          setSearch(v);
          select("All");
          setCount(12);
        }}
      />
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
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
              borderRadius: 16,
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
      </View>
      <Text style={ui.label}>{filtered.length} products</Text>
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
              setQty(wholesale ? "5" : "1");
            }}
            style={{
              width: "48%",
              backgroundColor: ui.card.backgroundColor,
              borderRadius: 12,
              padding: 10,
              gap: 5,
              borderWidth: 1,
              borderColor: ui.card.borderColor,
            }}
          >
            <Image
              resizeMode="contain"
              source={photo(p.imagePath)}
              style={{
                width: "100%",
                height: 120,
                borderRadius: 9,
                backgroundColor: "#fff",
              }}
            />
            <Text style={ui.label}>{p.category}</Text>
            <Text style={{ fontWeight: "600", color: ui.title.color }}>
              {p.name}
            </Text>
            <Text
              style={[ui.body, { color: ui.brand.color, fontWeight: "700" }]}
            >
              {money(p.unitPricePaise)}
            </Text>
          </Pressable>
        ))}
      </View>
      {!filtered.length && (
        <Text style={ui.body}>No products match this search.</Text>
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
