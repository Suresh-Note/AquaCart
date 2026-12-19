import { useState } from "react";
import { Pop } from "../components/Feedback";
import { Keyboard, Pressable, Text, View, TextInput } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "../features/auth/controls";

const pages = {
  Catalog: ["Home", "home-outline", "home"],
  Categories: ["Categories", "grid-outline", "grid"],
  Orders: ["My orders", "cube-outline", "cube"],
  Account: ["Account", "person-circle-outline", "person-circle"],
  Cart: ["My cart", "cart-outline", "cart"],
  Service: ["Service", "construct-outline", "construct"],
  Wishlist: ["Wishlist", "heart-outline", "heart"],
  Address: ["Delivery address", "location-outline", "location"],
} as const;
export type Tab = keyof typeof pages;
type Nav = {
  tab: Tab;
  go: (t: Tab) => void;
  wholesale: boolean;
  busy: boolean;
};
export function Header({
  tab,
  go,
  wholesale,
  busy,
  saved,
}: { saved: number } & Nav) {
  const { ui, dark, toggle } = useTheme(),
    home = tab === "Catalog";
  const icon = (
    label: string,
    name: React.ComponentProps<typeof Ionicons>["name"],
    press: () => void,
    count = 0,
  ) => (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      disabled={busy}
      onPress={press}
      style={ui.iconButton}
    >
      <Ionicons name={name} size={23} color={ui.title.color} />
      {count > 0 && <Badge count={count} />}
    </Pressable>
  );
  return (
    <View
      style={[
        ui.row,
        {
          backgroundColor: home
            ? ui.masthead.backgroundColor
            : ui.card.backgroundColor,
          paddingHorizontal: 8,
          paddingVertical: 4,
          gap: 0,
        },
      ]}
    >
      {home ? (
        <View style={[ui.row, { flex: 1, gap: 5, paddingLeft: 7 }]}>
          <Ionicons name="water" size={26} color={ui.ocean.color} />
          <View style={{ flex: 1 }}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[
                ui.brand,
                { fontStyle: "italic", fontSize: 23, color: ui.ocean.color },
              ]}
            >
              Aqua<Text style={{ color: ui.brand.color }}>Cart</Text>
            </Text>
            {wholesale && <Text style={ui.eyebrow}>Dealer portal</Text>}
          </View>
        </View>
      ) : (
        <>
          {icon("Back to home", "arrow-back", () => go("Catalog"))}
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[ui.title, { flex: 1, fontSize: 19 }]}
          >
            {wholesale && tab === "Cart"
              ? "Bulk order"
              : wholesale && tab === "Orders"
                ? "Dealer orders"
                : pages[tab][0]}
          </Text>
        </>
      )}
      {icon(
        dark ? "Light mode" : "Dark mode",
        dark ? "sunny-outline" : "moon-outline",
        toggle,
      )}
      {tab !== "Orders" &&
        icon("My orders", "cube-outline", () => go("Orders"))}
      {tab !== "Wishlist" &&
        icon("Wishlist", "heart-outline", () => go("Wishlist"), saved)}
    </View>
  );
}
function Badge({ count }: { count: number }) {
  const { ui } = useTheme();
  return (
    <Text
      style={{
        position: "absolute",
        right: 0,
        top: 0,
        backgroundColor: "#ffba49",
        color: "#39200a",
        fontWeight: "800",
        minWidth: 17,
        textAlign: "center",
        paddingHorizontal: 3,
        lineHeight: 17,
        fontSize: 10,
        borderRadius: 10,
      }}
    >
      {count > 99 ? "99+" : count}
    </Text>
  );
}
export function BottomNav({
  tab,
  go,
  wholesale,
  busy,
  units,
}: Nav & { units: number }) {
  const { ui } = useTheme();
  const tabs: Tab[] = [
    "Catalog",
    "Categories",
    wholesale ? "Orders" : "Service",
    "Account",
    "Cart",
  ];
  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: ui.card.backgroundColor,
        borderTopWidth: 1,
        borderTopColor: ui.card.borderColor,
        elevation: 8,
      }}
    >
      {tabs.map((t) => {
        const active = t === tab,
          color = active ? ui.ocean.color : ui.label.color;
        const label =
          t === "Cart"
            ? "Cart"
            : t === "Orders"
              ? "Orders"
              : wholesale && t === "Catalog"
                ? "Wholesale"
                : pages[t][0];
        return (
          <Pressable
            key={t}
            disabled={busy}
            accessibilityRole="tab"
            accessibilityState={{ selected: active, disabled: busy }}
            accessibilityLabel={
              t === "Cart" ? "Cart, " + units + " items" : label
            }
            onPress={() => {
              Keyboard.dismiss();
              go(t);
            }}
            style={{ flex: 1, alignItems: "center", paddingBottom: 6, gap: 2 }}
          >
            <View
              style={{
                width: 36,
                height: 3,
                backgroundColor: active ? ui.ocean.color : "transparent",
                borderBottomLeftRadius: 3,
                borderBottomRightRadius: 3,
              }}
            />
            <View style={{ width: 46, alignItems: "center", paddingTop: 3 }}>
              <Pop value={active}>
                <Ionicons
                  name={pages[t][active ? 2 : 1]}
                  size={23}
                  color={color}
                />
              </Pop>
              {t === "Cart" && units > 0 && <Badge count={units} />}
            </View>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{
                fontSize: 11,
                fontWeight: active ? "800" : "500",
                color,
              }}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
export function SearchBar({
  value,
  change,
  sort,
}: {
  value: string;
  change: (s: string) => void;
  sort: () => void;
}) {
  const { ui, fontsReady } = useTheme();
  const [focused, highlight] = useState(false);
  return (
    <View
      style={{
        backgroundColor: ui.masthead.backgroundColor,
        paddingHorizontal: 12,
        paddingTop: 3,
        paddingBottom: 10,
      }}
    >
      <View
        style={[
          ui.row,
          {
            backgroundColor: ui.card.backgroundColor,
            paddingLeft: 12,
            borderRadius: 9,
            gap: 6,
            borderColor: focused ? ui.ocean.color : ui.card.borderColor,
            borderWidth: 1,
          },
        ]}
      >
        <Ionicons name="search-outline" size={21} color={ui.brand.color} />
        <TextInput
          value={value}
          onFocus={() => highlight(true)}
          onBlur={() => highlight(false)}
          cursorColor={ui.ocean.color}
          onChangeText={change}
          accessibilityLabel="Search products"
          returnKeyType="search"
          style={{
            fontSize: value ? 17 : 15,
            fontFamily: fontsReady ? "Inter_500Medium" : "sans-serif-medium",
            flex: 1,
            minHeight: 45,
            color: ui.title.color,
          }}
          placeholderTextColor={ui.label.color}
          placeholder="Search products and brands"
          autoCorrect={false}
        />
        {!!value && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={() => change("")}
            hitSlop={8}
          >
            <Ionicons name="close-circle" size={21} color={ui.label.color} />
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sort products"
          style={ui.iconButton}
          onPress={sort}
        >
          <Ionicons name="swap-vertical" size={20} color={ui.brand.color} />
        </Pressable>
      </View>
    </View>
  );
}
