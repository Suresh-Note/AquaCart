import { FormScroll } from "../../components/FormScroll";
import { ScreenTransition } from "../../components/Feedback";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Alert,
  BackHandler,
  Image,
  ScrollView,
  Keyboard,
  Modal,
  Pressable,
  Text,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  BottomNav,
  Header,
  SearchBar,
  type Tab,
} from "../../navigation/StoreNav";
import { Categories } from "../catalog/Storefront";
import { DealerOverview } from "../dealer/DealerOverview";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { collection, doc } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { photo } from "../catalog/images";
import { api, ApiError } from "../../lib/api";
import { Action, useTheme } from "../auth/controls";
import { Reveal } from "../../components/Reveal";
import Catalog, { sorts, type Sort } from "../catalog/Catalog";
import {
  money,
  type Product,
  type Point,
  type DeliveryAddress,
  type CartLine,
} from "../catalog/types";
import { useOrders, orderStatusLabel } from "../orders/useOrders";
import DeliveryForm from "./DeliveryForm";
import EditQuantity from "./EditQuantity";

type Quantities = Record<string, number>;
type Attempt = {
  attemptId: string;
  items: CartLine[];
  deliveryAddress: DeliveryAddress;
};
interface Result {
  orderId: string;
  amountPaise: number;
}
const steps = ["Processing", "Packed", "Shipped", "Delivered"];
function OrderProgress({ stage }: { stage: string }) {
  const { ui } = useTheme();
  const current = steps.findIndex((step) => step.toLowerCase() === stage);
  if (current < 0) return null;
  return (
    <Reveal key={stage}>
      <View
        accessible
        accessibilityLabel={`Step ${current + 1} of 4, ${steps[current]}`}
        style={{ flexDirection: "row", gap: 5 }}
      >
        {steps.map((label, index) => (
          <View key={label} style={{ flex: 1, gap: 5 }}>
            <View
              style={{
                height: 5,
                borderRadius: 4,
                backgroundColor:
                  index <= current ? ui.brand.color : ui.card.borderColor,
              }}
            />
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              style={[
                ui.label,
                { fontSize: 11, fontWeight: index === current ? "800" : "500" },
              ]}
            >
              {label}
            </Text>
          </View>
        ))}
      </View>
    </Reveal>
  );
}

export type ShopProps = {
  uid: string;
  details: ReactNode;
  settings: ReactNode;
};
export default function Shop({
  uid,
  details,
  settings,
  dealer,
  service,
}: ShopProps & { dealer?: { businessName: string }; service?: ReactNode }) {
  const wholesale = dealer !== undefined;
  const { ui, motion } = useTheme();
  const scroll = useRef<ScrollView>(null);
  const top = useCallback(
    () => scroll.current?.scrollTo({ y: 0, animated: false }),
    [],
  );
  const [search, setSearch] = useState(""),
    [category, select] = useState("All"),
    [sort, setSort] = useState<Sort>("Featured"),
    [sorting, showSort] = useState(false);
  const [saved, setSaved] = useState<string[]>([]),
    [savedReady, markReady] = useState(false);
  const wishlistKey = "aquacart:wishlist:" + uid;
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(wishlistKey)
      .then((value) => {
        if (active && value) {
          const parsed = JSON.parse(value);
          if (Array.isArray(parsed))
            setSaved(parsed.filter((id) => typeof id === "string"));
        }
      })
      .catch(() => say("Could not open your wishlist."))
      .finally(() => {
        if (active) markReady(true);
      });
    return () => {
      active = false;
    };
  }, [wishlistKey]);
  useEffect(() => {
    if (savedReady)
      AsyncStorage.setItem(wishlistKey, JSON.stringify(saved)).catch(() =>
        say("Could not save your wishlist."),
      );
  }, [saved, wishlistKey, savedReady]);
  function toggle(id: string) {
    if (savedReady)
      setSaved((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
      );
  }
  const addressFrom = useRef<Tab>("Catalog");
  function go(next: Tab) {
    if (locked.current) return;
    if (next === "Address") addressFrom.current = tab;
    if (next === "Catalog") {
      select("All");
      setSearch("");
      setSort("Featured");
    }
    setTab(next);
    say("");
    top();
  }
  function choose(c: string) {
    Keyboard.dismiss();
    go("Catalog");
    select(c);
  }
  const storageKey = "aquacart:cod:" + uid,
    draftKey = "aquacart:cart:" + uid;
  const [tab, setTab] = useState<Tab>("Catalog"),
    [products, setProducts] = useState<Product[]>([]),
    [reload, refresh] = useState(0),
    [loadError, setLoadError] = useState("");
  const [cart, setCart] = useState<Quantities>({}),
    [text, setText] = useState(""),
    [point, setPoint] = useState<Point | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [message, say] = useState(""),
    [receipt, setReceipt] = useState("");
  const locked = useRef(false),
    { orders, error } = useOrders(uid);
  const current = attempt
    ? orders.find((o) => o.attemptId === attempt.attemptId)
    : undefined;
  useEffect(() => {
    top();
    if (
      tab === "Catalog" &&
      category === "All" &&
      !search &&
      sort === "Featured"
    )
      return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!locked.current) {
        go("Catalog");
      }
      return true;
    });
    return () => listener.remove();
  }, [tab, top, category, search, sort]);
  useEffect(() => {
    let active = true;
    setLoadError("");
    api<Product[]>("/api/catalog?all=1")
      .then((rows) => {
        if (
          !Array.isArray(rows) ||
          !rows.length ||
          rows.some((p) => p.priceTier !== (wholesale ? "wholesale" : "retail"))
        )
          throw new Error("Could not load pricing for this account.");
        if (active) setProducts(rows);
      })
      .catch((e) => {
        if (active) setLoadError(e.message);
      });
    return () => {
      active = false;
    };
  }, [uid, wholesale, reload]);
  useEffect(() => {
    let active = true;
    AsyncStorage.multiGet([draftKey, storageKey])
      .then((values) => {
        if (!active) return;
        const draft = values[0][1] ? JSON.parse(values[0][1]) : null;
        if (draft) {
          setCart(draft.cart ?? {});
          setText(draft.text ?? "");
          setPoint(draft.point ?? null);
        }
        if (values[1][1]) {
          const saved = JSON.parse(values[1][1]) as Attempt;
          setAttempt(saved);
          setTab("Cart");
        }
      })
      .catch(() => {
        if (active)
          say(
            "Could not restore the cart. Check order history before placing another order.",
          );
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [storageKey, draftKey]);
  useEffect(() => {
    if (ready)
      AsyncStorage.setItem(
        draftKey,
        JSON.stringify({ cart, text, point }),
      ).catch(() => say("Could not save this cart on the device."));
  }, [cart, text, point, ready, draftKey]);
  useEffect(() => {
    if (!current || current.paymentMethod !== "cod") return;
    setAttempt(null);
    setCart({});
    setReceipt(current.id);
    setTab("Orders");
    say("");
    AsyncStorage.removeItem(storageKey).catch(() => {});
  }, [current, storageKey]);
  const lines = attempt
    ? attempt.items
    : Object.entries(cart)
        .filter(([, q]) => q > 0)
        .map(([productId, quantity]) => ({ productId, quantity }) as CartLine);
  const lineViews = lines.map((l) => {
    const p = products.find((v) => v.id === l.productId);
    const frozen = current?.items?.find((v) => v.productId === l.productId);
    return {
      ...l,
      p,
      name: frozen?.productName ?? p?.name ?? l.productId,
      price:
        frozen?.unitPricePaise ??
        l.quotedUnitPricePaise ??
        p?.unitPricePaise ??
        0,
    };
  });
  const total =
    current?.amountPaise ??
    lineViews.reduce((s, l) => s + l.price * l.quantity, 0);
  function change(p: Product, n: number) {
    setCart((c) => {
      const next = { ...c };
      if (n > 0) next[p.id] = Math.min(n, p.maxQuantity);
      else delete next[p.id];
      return next;
    });
  }
  async function run(fn: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    say("");
    try {
      await fn();
    } catch (e) {
      say(e instanceof Error ? e.message : "Could not complete this request.");
    } finally {
      setBusy(false);
      locked.current = false;
    }
  }
  function review() {
    Alert.alert(
      "Confirm your order",
      `Pay ${money(total)} in cash on delivery.\n\n${attempt?.deliveryAddress.text ?? text.trim()}`,
      [
        { text: "Go back", style: "cancel" },
        { text: "Place order", onPress: placeOrder },
      ],
    );
  }
  function placeOrder() {
    void run(async () => {
      let next = attempt;
      if (!next) {
        if (
          !point ||
          text.trim().length < 5 ||
          !lines.length ||
          lineViews.some((l) => !l.p)
        )
          throw new Error("Check the cart and select a delivery address.");
        next = {
          attemptId: doc(collection(db, "orders")).id,
          items: lineViews.map((l) => ({
            productId: l.productId,
            quantity: l.quantity,
            quotedUnitPricePaise: l.price,
          })),
          deliveryAddress: { ...point, text: text.trim() },
        };
      }
      await AsyncStorage.setItem(storageKey, JSON.stringify(next));
      setAttempt(next);
      setReceipt("");
      let result: Result;
      try {
        result = await api<Result>("/api/checkout/create-order", next);
      } catch (e) {
        if (e instanceof ApiError && e.code === "price_changed") {
          await AsyncStorage.removeItem(storageKey);
          setAttempt(null);
          setProducts([]);
          refresh((n) => n + 1);
        }
        throw e;
      }
      setReceipt(result.orderId);
      setCart({});
      setAttempt(null);
      setTab("Orders");
      await AsyncStorage.removeItem(storageKey);
    });
  }
  function unlock() {
    void run(async () => {
      await AsyncStorage.removeItem(storageKey);
      setAttempt(null);
      setCart(Object.fromEntries(lines.map((l) => [l.productId, l.quantity])));
      if (attempt) {
        setText(attempt.deliveryAddress.text);
        setPoint(attempt.deliveryAddress);
      }
      say("Check order history before placing another order.");
    });
  }
  const units = lines.reduce((s, l) => s + l.quantity, 0);

  const nav = { tab, go, wholesale, busy };
  const address = (
    <DeliveryForm
      text={text}
      point={point}
      changeText={setText}
      choose={setPoint}
    />
  );
  const shortcuts: Tab[] = [
    "Orders",
    "Wishlist",
    "Address",
    service ? "Service" : "Cart",
  ];
  const canReview =
    !!attempt ||
    (!!point && text.trim().length >= 5 && lineViews.every((l) => l.p));
  return (
    <>
      <Header {...nav} saved={saved.length} />
      {tab === "Catalog" && (
        <SearchBar
          value={search}
          change={(v) => {
            setSearch(v);
            select("All");
            top();
          }}
          sort={() => {
            Keyboard.dismiss();
            showSort(true);
          }}
        />
      )}
      <ScreenTransition page={tab}>
        <FormScroll
          scrollRef={scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={[
            ui.page,
            { paddingTop: tab === "Catalog" ? 6 : 12, paddingBottom: 22 },
          ]}
        >
          {dealer && tab === "Catalog" && !search && category === "All" && (
            <DealerOverview
              businessName={dealer.businessName}
              units={units}
              total={ready && lineViews.every((l) => l.price > 0) ? total : null}
              orders={error ? null : orders.length}
              openOrders={() => go("Orders")}
              openCart={() => go("Cart")}
            />
          )}
          {tab === "Catalog" && !search && (
            <Pressable
              accessibilityRole="button"
              disabled={!!attempt}
              onPress={() => go("Address")}
              style={[ui.row, { gap: 6, minHeight: 32 }]}
            >
              <Ionicons
                name="location-outline"
                size={18}
                color={ui.brand.color}
              />
              <Text
                style={[ui.label, { flex: 1, fontSize: 13, fontWeight: "600" }]}
                numberOfLines={1}
              >
                {text.trim() && point
                  ? "Deliver to " + text
                  : "Set your delivery location"}
              </Text>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={ui.brand.color}
              />
            </Pressable>
          )}
          {tab === "Address" &&
            (attempt ? (
              <Text style={ui.body}>
                Finish the current checkout before changing your address.
              </Text>
            ) : (
              <>
                {address}
                <Action
                  title={
                    addressFrom.current === "Cart"
                      ? "Continue to cart"
                      : "Use this address"
                  }
                  disabled={!point || text.trim().length < 5}
                  onPress={() => go(addressFrom.current)}
                />
              </>
            ))}
          {tab === "Account" && (
            <>
              {details}
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  rowGap: 10,
                }}
              >
                {shortcuts.map((t) => (
                  <Pressable
                    key={t}
                    accessibilityRole="button"
                    onPress={() => go(t)}
                    style={[
                      ui.card,
                      ui.row,
                      { width: "48.5%", gap: 7, padding: 12 },
                    ]}
                  >
                    <Ionicons
                      size={22}
                      color={ui.brand.color}
                      name={
                        t === "Orders"
                          ? "cube-outline"
                          : t === "Wishlist"
                            ? "heart-outline"
                            : t === "Service"
                              ? "construct-outline"
                              : t === "Cart"
                                ? "cart-outline"
                                : "location-outline"
                      }
                    />
                    <Text
                      style={[
                        ui.label,
                        { flex: 1, fontWeight: "700", color: ui.title.color },
                      ]}
                    >
                      {t === "Orders" ? "My orders" : t}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {settings}
            </>
          )}
          {tab === "Categories" && (
            <>
              <Text style={ui.title}>Shop by category</Text>
              {products.length ? (
                <Categories
                  products={products}
                  choose={choose}
                  full
                  selected={category}
                />
              ) : (
                !loadError && <Text style={ui.body}>Loading categories…</Text>
              )}
              <Action
                title="View all products"
                secondary
                onPress={() => choose("All")}
              />
            </>
          )}
          {tab === "Service" && service}
          {message && (
            <Text accessibilityLiveRegion="polite" style={ui.body}>
              {message}
            </Text>
          )}
          {loadError &&
            ["Catalog", "Wishlist", "Categories", "Cart"].includes(tab) && (
              <>
                <Text style={ui.error}>{loadError}</Text>
                <Action
                  title="Reload products"
                  onPress={() => refresh((n) => n + 1)}
                />
              </>
            )}
          {(tab === "Catalog" || tab === "Wishlist") &&
            (products.length ? (
              <Catalog
                search={search}
                category={category}
                choose={choose}
                sort={sort}
                showSort={() => showSort(true)}
                saved={saved}
                toggle={toggle}
                wishlist={tab === "Wishlist"}
                openCart={() => go("Cart")}
                cart={cart}
                products={products}
                wholesale={wholesale}
                quickAdd={(p, n) => {
                  if (ready && !attempt && !locked.current)
                    change(p, (cart[p.id] ?? 0) + n);
                }}
                locked={!ready || busy || !!attempt}
                add={(p, n) => {
                  const next = (cart[p.id] ?? 0) + n;
                  if (next > p.maxQuantity) {
                    say(
                      "Maximum " +
                        p.maxQuantity +
                        " units per order for " +
                        p.name +
                        ".",
                    );
                    return;
                  }
                  change(p, next);
                  setTab("Cart");
                  say("");
                }}
              />
            ) : (
              !loadError && <Text style={ui.body}>Loading catalog…</Text>
            ))}
          {tab === "Cart" &&
            (!ready ? (
              <Text style={ui.body}>Opening cart…</Text>
            ) : !lines.length ? (
              <Reveal>
                <View
                  style={[
                    ui.card,
                    { alignItems: "center", paddingVertical: 30 },
                  ]}
                >
                  <Ionicons
                    name="bag-handle-outline"
                    size={42}
                    color={ui.brand.color}
                  />
                  <Text style={ui.title}>Your cart is empty</Text>
                  <Action
                    title="Browse catalog"
                    onPress={() => go("Catalog")}
                  />
                </View>
              </Reveal>
            ) : (
              <>
                {lineViews.map((l) => (
                  <View key={l.productId} style={ui.card}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 14,
                      }}
                    >
                      {l.p && (
                        <Image
                          accessibilityLabel={l.name}
                          resizeMode="contain"
                          source={photo(l.p.imagePath)}
                          style={{
                            width: 86,
                            height: 86,
                            backgroundColor: "white",
                            borderRadius: 12,
                          }}
                        />
                      )}
                      <View style={{ flex: 1, gap: 5 }}>
                        <Text
                          style={[
                            ui.body,
                            { color: ui.title.color, fontWeight: "700" },
                          ]}
                        >
                          {l.name}
                        </Text>
                        <Text style={ui.label}>
                          {l.quantity} × {money(l.price)}
                        </Text>
                        <Text style={[ui.title, { fontSize: 18 }]}>
                          {money(l.price * l.quantity)}
                        </Text>
                      </View>
                    </View>
                    {!attempt && l.p && (
                      <View
                        style={[
                          ui.row,
                          {
                            flexWrap: "wrap",
                            borderTopWidth: 1,
                            borderColor: ui.card.borderColor,
                            paddingTop: 10,
                            justifyContent: "space-between",
                          },
                        ]}
                      >
                        <View style={[ui.row, { gap: 2 }]}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Decrease quantity"
                            disabled={busy || l.quantity < 2}
                            onPress={() => change(l.p!, l.quantity - 1)}
                            style={[
                              ui.iconButton,
                              ui.secondary,
                              { opacity: l.quantity < 2 ? 0.45 : 1 },
                            ]}
                          >
                            <Ionicons
                              name="remove"
                              size={20}
                              color={ui.brand.color}
                            />
                          </Pressable>
                          <EditQuantity
                            product={l.p}
                            quantity={l.quantity}
                            disabled={busy}
                            change={(n) => change(l.p!, n)}
                          />
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Increase quantity"
                            disabled={busy || l.quantity >= l.p.maxQuantity}
                            onPress={() => change(l.p!, l.quantity + 1)}
                            style={[
                              ui.iconButton,
                              ui.secondary,
                              {
                                opacity:
                                  l.quantity >= l.p.maxQuantity ? 0.45 : 1,
                              },
                            ]}
                          >
                            <Ionicons
                              name="add"
                              size={20}
                              color={ui.brand.color}
                            />
                          </Pressable>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          disabled={busy}
                          onPress={() => change(l.p!, 0)}
                          style={[ui.row, { minHeight: 44, gap: 5 }]}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={17}
                            color={ui.label.color}
                          />
                          <Text style={ui.label}>Remove</Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                ))}
                <View
                  style={[
                    ui.row,
                    { justifyContent: "space-between", flexWrap: "wrap" },
                  ]}
                >
                  <Text style={ui.label}>
                    {units} {units === 1 ? "unit" : "units"} ·{" "}
                    {wholesale ? "Wholesale" : "Retail"}
                  </Text>
                  <Text style={ui.title}>Subtotal {money(total)}</Text>
                </View>
                {attempt ? (
                  <Text style={ui.body}>
                    {attempt.deliveryAddress.text} ·{" "}
                    {attempt.deliveryAddress.latitude.toFixed(5)},{" "}
                    {attempt.deliveryAddress.longitude.toFixed(5)}
                  </Text>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Edit delivery address"
                    onPress={() => go("Address")}
                    style={[ui.card, ui.row]}
                  >
                    <Ionicons
                      name="location-outline"
                      size={23}
                      color={ui.brand.color}
                    />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={[ui.title, { fontSize: 16 }]}>
                        Delivery address
                      </Text>
                      <Text style={ui.label}>
                        {point && text.trim().length >= 5
                          ? text
                          : "Choose an address and map pin"}
                      </Text>
                    </View>
                    <Text style={{ fontWeight: "700", color: ui.ocean.color }}>
                      {canReview ? "Edit" : "Add"}
                    </Text>
                  </Pressable>
                )}
                <View style={[ui.card, ui.secondary]}>
                  <Text
                    style={[
                      ui.body,
                      { color: ui.brand.color, fontWeight: "700" },
                    ]}
                  >
                    Cash on delivery
                  </Text>
                  <Text style={ui.body}>
                    Pay {money(total)} when your order arrives.
                  </Text>
                </View>
                {attempt && (
                  <Action
                    secondary
                    title="Edit as a new cart"
                    disabled={busy}
                    onPress={unlock}
                  />
                )}
              </>
            ))}
          {tab === "Orders" && (
            <>
              <View style={[ui.row, { paddingVertical: 6 }]}>
                <Ionicons
                  name="time-outline"
                  size={18}
                  color={ui.brand.color}
                />
                <Text style={ui.label}>
                  {wholesale ? "Dealer orders" : "Your purchases"} ·{" "}
                  {orders.length} {orders.length === 1 ? "order" : "orders"}
                </Text>
              </View>
              {!!receipt && (
                <Reveal key={receipt}>
                  <View
                    accessibilityLiveRegion="polite"
                    style={[ui.card, ui.secondary]}
                  >
                    <Text style={[ui.brand, { fontSize: 21 }]}>
                      ✓ Order placed
                    </Text>
                    <Text selectable style={ui.body}>
                      {receipt}
                    </Text>
                  </View>
                </Reveal>
              )}
              {error ? (
                <Text style={ui.error}>{error}</Text>
              ) : (
                !orders.length &&
                !receipt && (
                  <View
                    style={[
                      ui.card,
                      { alignItems: "center", paddingVertical: 32 },
                    ]}
                  >
                    <Ionicons
                      name="cube-outline"
                      size={46}
                      color={ui.brand.color}
                    />
                    <Text style={ui.title}>No orders yet</Text>
                    <Text style={ui.body}>Track your purchases here.</Text>
                    <Action
                      title="Start shopping"
                      onPress={() => go("Catalog")}
                    />
                  </View>
                )
              )}
              {orders.map((o) => (
                <View key={o.id} style={ui.card}>
                  <Text
                    style={[
                      ui.body,
                      { color: ui.brand.color, fontWeight: "700" },
                    ]}
                  >
                    {orderStatusLabel(o)}
                  </Text>
                  {o.paymentMethod === "cod" && (
                    <OrderProgress stage={o.orderStatus} />
                  )}
                  <Text style={ui.label} selectable>
                    {o.id}
                  </Text>
                  {(o.items ?? [o]).map((l) => {
                    const item = products.find((p) => p.id === l.productId);
                    return (
                      <View style={ui.row} key={l.productId}>
                        {item && (
                          <Image
                            resizeMode="contain"
                            source={photo(item.imagePath)}
                            style={{
                              width: 66,
                              height: 66,
                              borderRadius: 10,
                              backgroundColor: "white",
                            }}
                          />
                        )}
                        <View style={{ flex: 1, gap: 3 }}>
                          <Text
                            style={[
                              ui.body,
                              { fontWeight: "600", color: ui.title.color },
                            ]}
                          >
                            {l.productName}
                          </Text>
                          <Text style={ui.label}>
                            {l.quantity} × {money(l.unitPricePaise)}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                  <View
                    style={[
                      ui.row,
                      {
                        justifyContent: "space-between",
                        borderTopWidth: 1,
                        borderColor: ui.card.borderColor,
                        paddingTop: 12,
                      },
                    ]}
                  >
                    <Text style={ui.label}>Order total</Text>
                    <Text style={ui.title}>{money(o.amountPaise)}</Text>
                  </View>
                  {o.deliveryAddress && (
                    <Text style={ui.body}>
                      {o.deliveryAddress.text} ·{" "}
                      {o.deliveryAddress.latitude.toFixed(5)},{" "}
                      {o.deliveryAddress.longitude.toFixed(5)}
                    </Text>
                  )}
                  {o.createdAt && (
                    <Text style={ui.label}>
                      {o.createdAt.toDate().toLocaleString("en-IN")}
                    </Text>
                  )}
                </View>
              ))}
            </>
          )}
        </FormScroll>
      </ScreenTransition>
      {tab === "Cart" && ready && lines.length > 0 && (
        <View
          style={[
            ui.row,
            {
              padding: 12,
              backgroundColor: ui.card.backgroundColor,
              borderTopWidth: 1,
              borderTopColor: ui.card.borderColor,
            },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={ui.label}>
              Total · {units} {units === 1 ? "item" : "items"}
            </Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={ui.title}>
              {money(total)}
            </Text>
          </View>
          <Action
            title={
              busy
                ? "Placing order…"
                : attempt
                  ? "Retry same order"
                  : canReview
                    ? "Review order"
                    : "Add address"
            }
            disabled={busy || (!attempt && lineViews.some((l) => !l.p))}
            onPress={() => (canReview ? review() : go("Address"))}
          />
        </View>
      )}
      <BottomNav {...nav} units={units} />
      <Modal
        visible={sorting}
        transparent
        animationType={motion ? "fade" : "none"}
        onRequestClose={() => showSort(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "flex-end",
            backgroundColor: "#001a2388",
          }}
        >
          <Pressable
            style={{ flex: 1 }}
            accessibilityLabel="Dismiss"
            onPress={() => showSort(false)}
          />
          <View
            style={[
              ui.card,
              {
                paddingBottom: 34,
                borderBottomLeftRadius: 0,
                borderBottomRightRadius: 0,
              },
            ]}
          >
            <Text style={ui.title}>Sort by</Text>
            {sorts.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="radio"
                accessibilityState={{ checked: item === sort }}
                onPress={() => {
                  setSort(item);
                  showSort(false);
                  top();
                }}
                style={[ui.row, { minHeight: 44 }]}
              >
                <Ionicons
                  name={item === sort ? "radio-button-on" : "radio-button-off"}
                  size={22}
                  color={ui.brand.color}
                />
                <Text style={ui.body}>{item}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </>
  );
}
