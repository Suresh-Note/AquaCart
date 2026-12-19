import { FormScroll } from "../../components/FormScroll";
import { Pop } from "../../components/Feedback";
import ProductPhoto from "./ProductPhoto";
import { Reveal } from "../../components/Reveal";
import { useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Action, Field, useTheme } from "../auth/controls";
import { money, type Product } from "./types";
import { photo } from "./images";
import { Categories, Spotlight } from "./Storefront";
import { WholesaleRow } from "../dealer/WholesaleRow";
import { useEffect } from "react";

export const sorts = [
  "Featured",
  "Price low to high",
  "Price high to low",
  "Name A to Z",
] as const;
export type Sort = (typeof sorts)[number];
export default function Catalog({
  cart,
  products,
  wholesale,
  quickAdd,
  add,
  locked,
  search,
  category,
  choose,
  sort,
  showSort,
  saved,
  toggle,
  wishlist,
  openCart,
}: {
  cart: Record<string, number>;
  products: Product[];
  wholesale: boolean;
  quickAdd: (p: Product, quantity: number) => void;
  add: (p: Product, qty: number) => void;
  locked: boolean;
  search: string;
  category: string;
  choose: (c: string) => void;
  sort: Sort;
  showSort: () => void;
  saved: string[];
  toggle: (id: string) => void;
  wishlist: boolean;
  openCart: () => void;
}) {
  const { ui, motion } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const singleColumn = width < 330 || fontScale > 1.35;
  const [id, detail] = useState(""),
    [qty, setQty] = useState("1"),
    [count, setCount] = useState(12);

  useEffect(() => setCount(12), [category, search, sort, wishlist]);
  function open(p: Product) {
    detail(p.id);
    setQty(
      String(
        Math.max(
          1,
          Math.min(wholesale ? 5 : 1, p.maxQuantity - (cart[p.id] ?? 0)),
        ),
      ),
    );
  }
  function heart(p: Product) {
    const active = saved.includes(p.id);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        accessibilityLabel={
          (active ? "Remove from wishlist, " : "Save to wishlist, ") + p.name
        }
        onPress={(e) => {
          e.stopPropagation();
          toggle(p.id);
        }}
        style={{
          width: 36,
          height: 36,
          alignItems: "center",
          justifyContent: "center",
          borderWidth: 1,
          borderColor: ui.card.borderColor,
          borderRadius: 20,
          backgroundColor: ui.card.backgroundColor,
        }}
        hitSlop={4}
      >
        <Pop value={active}>
          <Ionicons
            name={active ? "heart" : "heart-outline"}
            size={20}
            color={active ? ui.saved.color : ui.label.color}
          />
        </Pop>
      </Pressable>
    );
  }
  const product = products.find((p) => p.id === id);
  const filtered = products.filter(
    (p) =>
      (wishlist
        ? saved.includes(p.id)
        : category === "All" || category === p.category) &&
      (wishlist ||
        (p.name + " " + p.category)
          .toLowerCase()
          .includes(search.trim().toLowerCase())),
  );
  if (sort === sorts[1])
    filtered.sort((a, b) => a.unitPricePaise - b.unitPricePaise);
  else if (sort === sorts[2])
    filtered.sort((a, b) => b.unitPricePaise - a.unitPricePaise);
  else if (sort === sorts[3])
    filtered.sort((a, b) => a.name.localeCompare(b.name));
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
        <View
          style={[
            ui.row,
            {
              paddingHorizontal: 12,
              backgroundColor: ui.card.backgroundColor,
              paddingVertical: 6,
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to catalog"
            onPress={() => detail("")}
            style={ui.iconButton}
          >
            <Ionicons name="arrow-back" size={24} color={ui.title.color} />
          </Pressable>
          <Text numberOfLines={1} style={[ui.title, { flex: 1, fontSize: 18 }]}>
            {product.category}
          </Text>
          {heart(product)}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open cart"
            onPress={() => {
              detail("");
              openCart();
            }}
            style={ui.iconButton}
          >
            <Ionicons name="cart-outline" size={24} color={ui.title.color} />
          </Pressable>
        </View>
        <FormScroll
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={ui.page}
        >
          <View style={ui.card}>
            <ProductPhoto
              name={product.name}
              source={photo(product.imagePath)}
            />
            <Text style={ui.eyebrow}>
              {wholesale ? "Dealer exclusive pricing" : "Retail price"}
            </Text>
            <Text style={ui.title}>{product.name}</Text>

            <Text
              style={[ui.body, { fontWeight: "700", color: ui.brand.color }]}
            >
              <Text style={ui.brand}>{money(product.unitPricePaise)}</Text> per
              unit
            </Text>
            <Text style={ui.body}>{product.description}</Text>
            <View style={ui.row}>
              <Ionicons name="cash-outline" size={19} color={ui.brand.color} />
              <Text style={ui.label}>Cash on delivery</Text>
            </View>
            {remaining > 0 ? (
              <>
                <Field
                  label={`Quantity (1–${remaining})`}
                  value={qty}
                  onChangeText={setQty}
                  selectTextOnFocus
                  keyboardType="number-pad"
                />
                <View style={[ui.row, { flexWrap: "wrap" }]}>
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
          </View>
        </FormScroll>
        <View
          style={[
            ui.row,
            {
              padding: 12,
              backgroundColor: ui.card.backgroundColor,
              borderTopWidth: 1,
              borderColor: ui.card.borderColor,
            },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={ui.label}>
              {valid
                ? qty + " × " + money(product.unitPricePaise)
                : "Unit price"}
            </Text>
            <Text adjustsFontSizeToFit numberOfLines={1} style={ui.title}>
              {money(product.unitPricePaise * (valid ? Number(qty) : 1))}
            </Text>
          </View>
          <Action
            title={locked || remaining === 0 ? "View cart" : "Add to cart"}
            disabled={!locked && remaining > 0 && !valid}
            onPress={() => {
              detail("");
              if (locked || remaining === 0) openCart();
              else add(product, Number(qty));
            }}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
  return (
    <>
      {sheet}
      {!wishlist && !search && (
        <Categories products={products} selected={category} choose={choose} />
      )}
      {!wholesale &&
        !wishlist &&
        !search &&
        category === "All" &&
        sort === "Featured" && <Spotlight products={products} open={open} />}
      <View style={[ui.row, { justifyContent: "space-between" }]}>
        <View style={{ flex: 1 }}>
          <Text style={[ui.title, { fontSize: 18 }]}>
            {wishlist
              ? "Saved items"
              : search
                ? "Search results"
                : category === "All"
                  ? wholesale
                    ? "Bulk ordering"
                    : "Shop all products"
                  : category}
          </Text>
          <Text
            style={[ui.label, { fontSize: 12 }]}
            accessibilityLiveRegion="polite"
          >
            {filtered.length} {filtered.length === 1 ? "product" : "products"} ·{" "}
            {wholesale ? "Wholesale" : "Retail"} prices
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={showSort}
          style={[
            ui.row,
            {
              gap: 5,
              paddingHorizontal: 10,
              minHeight: 40,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: ui.card.borderColor,
              backgroundColor: ui.card.backgroundColor,
            },
          ]}
        >
          <Ionicons name="swap-vertical" size={16} color={ui.brand.color} />
          <Text style={[ui.label, { fontSize: 12, fontWeight: "700" }]}>
            {sort === "Featured" ? "Sort" : sort}
          </Text>
        </Pressable>
      </View>
      <Reveal key={category}>
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: "space-between",
            rowGap: 12,
          }}
        >
          {filtered.slice(0, count).map((p) =>
            wholesale ? (
              <WholesaleRow
                key={p.id}
                product={p}
                savedButton={heart(p)}
                quantity={cart[p.id] ?? 0}
                locked={locked}
                open={() => open(p)}
                openCart={openCart}
                add={(n) => quickAdd(p, n)}
              />
            ) : (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={p.name + ", " + money(p.unitPricePaise)}
                onPress={() => open(p)}
                style={({ pressed }) => ({
                  opacity: pressed ? 0.8 : 1,
                  width: singleColumn ? "100%" : "48.5%",
                  overflow: "hidden",
                  backgroundColor: ui.card.backgroundColor,
                  borderRadius: 12,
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
                <View style={{ position: "absolute", right: 6, top: 6 }}>
                  {heart(p)}
                </View>
                <Text style={[ui.eyebrow, { marginTop: 5, fontSize: 10 }]}>
                  {p.category}
                </Text>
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
                      {
                        flexShrink: 1,
                        color: ui.brand.color,
                        fontSize: 17,
                        fontWeight: "800",
                      },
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
            ),
          )}
        </View>
      </Reveal>
      {!filtered.length && (
        <View style={ui.card}>
          <Text style={ui.body}>
            {wishlist
              ? "Tap the heart on a product to save it here."
              : "No products match this search."}
          </Text>
          <Action
            title={wishlist ? "Start shopping" : "Clear filters"}
            secondary
            onPress={() => {
              choose("All");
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
