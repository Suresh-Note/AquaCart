import { useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, BackHandler, Image, Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { usePageTop } from "../../navigation/PageTop";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { collection, doc } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { photo } from "../catalog/images";
import { api, ApiError } from "../../lib/api";
import { Action, useTheme } from "../auth/controls";
import { Reveal } from "../../components/Reveal";
import Catalog from "../catalog/Catalog";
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
const tabs = {
  Catalog: "grid-outline",
  Cart: "bag-handle-outline",
  Orders: "receipt-outline",
  Service: "build-outline",
} as const;
type Tab = keyof typeof tabs;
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
export default function Shop({
  uid,
  wholesale = false,
  service,
}: {
  uid: string;
  wholesale?: boolean;
  service?: ReactNode;
}) {
  const { ui } = useTheme();
  const top = usePageTop();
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
    if (tab === "Catalog") return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!locked.current) {
        setTab("Catalog");
        say("");
      }
      return true;
    });
    return () => listener.remove();
  }, [tab, top]);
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
  return (
    <>
      <View
        style={[
          ui.row,
          {
            gap: 3,
            padding: 4,
            borderRadius: 18,
            backgroundColor: ui.card.backgroundColor,
            borderColor: ui.card.borderColor,
            borderWidth: 1,
          },
        ]}
      >
        {(Object.keys(tabs) as Tab[])
          .filter((t) => t !== "Service" || service)
          .map((t) => {
            const active = tab === t,
              color = active ? ui.actionText.color : ui.label.color;
            return (
              <Pressable
                key={t}
                accessibilityRole="tab"
                accessibilityLabel={
                  t === "Service"
                    ? "Service bookings"
                    : t === "Cart"
                      ? "Cart, " + units + " items"
                      : t
                }
                accessibilityState={{ selected: active, disabled: busy }}
                disabled={busy}
                onPress={() => {
                  setTab(t);
                  say("");
                }}
                style={({ pressed }) => ({
                  flex: 1,
                  paddingVertical: 9,
                  alignItems: "center",
                  gap: 4,
                  borderRadius: 14,
                  backgroundColor: active
                    ? ui.action.backgroundColor
                    : pressed
                      ? ui.secondary.backgroundColor
                      : "transparent",
                })}
              >
                <View>
                  <Ionicons name={tabs[t]} size={21} color={color} />
                  {t === "Cart" && units > 0 && (
                    <Text
                      style={{
                        position: "absolute",
                        left: 16,
                        top: -6,
                        minWidth: 17,
                        textAlign: "center",
                        borderRadius: 10,
                        paddingHorizontal: 4,
                        backgroundColor: "#ffcf78",
                        color: "#493006",
                        fontWeight: "800",
                        fontSize: 10,
                        lineHeight: 16,
                      }}
                    >
                      {units > 99 ? "99+" : units}
                    </Text>
                  )}
                </View>
                <Text style={{ fontSize: 12, fontWeight: "700", color }}>
                  {t}
                </Text>
              </Pressable>
            );
          })}
      </View>
      {tab === "Service" && service}
      {message && (
        <Text accessibilityLiveRegion="polite" style={ui.body}>
          {message}
        </Text>
      )}
      {loadError && tab !== "Service" && tab !== "Orders" && (
        <>
          <Text style={ui.error}>{loadError}</Text>
          <Action
            title="Reload products"
            onPress={() => refresh((n) => n + 1)}
          />
        </>
      )}
      {tab === "Catalog" &&
        (products.length ? (
          <Catalog
            cart={cart}
            products={products}
            wholesale={wholesale}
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
              style={[ui.card, { alignItems: "center", paddingVertical: 30 }]}
            >
              <Ionicons
                name="bag-handle-outline"
                size={42}
                color={ui.brand.color}
              />
              <Text style={ui.title}>Your cart is empty</Text>
              <Action
                title="Browse catalog"
                onPress={() => setTab("Catalog")}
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
                        width: 68,
                        height: 68,
                        backgroundColor: "white",
                        borderRadius: 12,
                      }}
                    />
                  )}
                  <Text
                    style={[
                      ui.body,
                      { flex: 1, color: ui.title.color, fontWeight: "700" },
                    ]}
                  >
                    {l.name}
                  </Text>
                </View>
                <Text style={ui.body}>
                  {l.quantity} × {money(l.price)} ·{" "}
                  {money(l.price * l.quantity)}
                </Text>
                {!attempt && l.p && (
                  <View
                    style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}
                  >
                    <Action
                      secondary
                      title="−1"
                      disabled={busy}
                      onPress={() => change(l.p!, l.quantity - 1)}
                    />
                    <Action
                      secondary
                      title="+1"
                      disabled={busy || l.quantity >= l.p.maxQuantity}
                      onPress={() => change(l.p!, l.quantity + 1)}
                    />
                    <EditQuantity
                      product={l.p}
                      quantity={l.quantity}
                      disabled={busy}
                      change={(n) => change(l.p!, n)}
                    />
                    <Action
                      secondary
                      title="Remove"
                      disabled={busy}
                      onPress={() => change(l.p!, 0)}
                    />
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
              <Text style={ui.brand}>Total {money(total)}</Text>
            </View>
            {attempt ? (
              <Text style={ui.body}>
                {attempt.deliveryAddress.text} ·{" "}
                {attempt.deliveryAddress.latitude.toFixed(5)},{" "}
                {attempt.deliveryAddress.longitude.toFixed(5)}
              </Text>
            ) : (
              <DeliveryForm
                text={text}
                point={point}
                changeText={setText}
                choose={setPoint}
              />
            )}
            <View style={[ui.card, ui.secondary]}>
              <Text
                style={[ui.body, { color: ui.brand.color, fontWeight: "700" }]}
              >
                Cash on delivery
              </Text>
              <Text style={ui.body}>
                Pay {money(total)} when your order arrives.
              </Text>
            </View>
            <Action
              title={
                busy
                  ? "Placing order…"
                  : attempt
                    ? "Retry same order"
                    : "Review order"
              }
              disabled={
                busy ||
                (!attempt &&
                  (!point ||
                    text.trim().length < 5 ||
                    lineViews.some((l) => !l.p)))
              }
              onPress={review}
            />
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
          <Text style={ui.title}>
            {wholesale ? "Dealer order history" : "Order history"}
          </Text>
          {!!receipt && (
            <Reveal key={receipt}>
              <View
                accessibilityLiveRegion="polite"
                style={[ui.card, ui.secondary]}
              >
                <Text style={[ui.brand, { fontSize: 21 }]}>✓ Order placed</Text>
                <Text selectable style={ui.body}>
                  {receipt}
                </Text>
              </View>
            </Reveal>
          )}
          {error ? (
            <Text style={ui.error}>{error}</Text>
          ) : (
            !orders.length && <Text style={ui.body}>No orders yet.</Text>
          )}
          {orders.map((o) => (
            <View key={o.id} style={ui.card}>
              <Text
                style={[ui.body, { color: ui.brand.color, fontWeight: "700" }]}
              >
                {orderStatusLabel(o)}
              </Text>
              {o.paymentMethod === "cod" && (
                <OrderProgress stage={o.orderStatus} />
              )}
              <Text style={ui.body} selectable>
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
                          width: 54,
                          height: 54,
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
              <Text style={ui.body}>Total {money(o.amountPaise)}</Text>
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
    </>
  );
}
