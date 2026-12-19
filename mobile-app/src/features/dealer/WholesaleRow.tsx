import type { ReactNode } from "react";
import { Image, Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "../auth/controls";
import { photo } from "../catalog/images";
import { money, type Product } from "../catalog/types";

type Props = {
  product: Product;
  quantity: number;
  savedButton: ReactNode;
  locked: boolean;
  open: () => void;
  openCart: () => void;
  add: (n: number) => void;
};

export function WholesaleRow({
  product,
  quantity,
  savedButton,
  locked,
  open,
  openCart,
  add,
}: Props) {
  const { ui } = useTheme();
  const remaining = product.maxQuantity - quantity;
  return (
    <View style={[ui.card, { width: "100%", padding: 12, gap: 10 }]}>
      <View style={[ui.row, { alignItems: "flex-start", gap: 6 }]}>
        <Pressable
          accessibilityRole="button"
          onPress={open}
          style={[ui.row, { flex: 1 }]}
        >
          <Image
            source={photo(product.imagePath)}
            resizeMode="contain"
            style={{
              width: 78,
              height: 88,
              backgroundColor: "white",
              borderRadius: 8,
            }}
          />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={ui.eyebrow}>{product.category}</Text>
            <Text
              style={[
                ui.body,
                { color: ui.title.color, fontWeight: "600", lineHeight: 20 },
              ]}
            >
              {product.name}
            </Text>
            <Text style={ui.label}>
              <Text style={[ui.brand, { fontSize: 18 }]}>
                {money(product.unitPricePaise)}
              </Text>{" "}
              / unit
            </Text>
          </View>
        </Pressable>
        {savedButton}
      </View>
      <View style={[ui.row, { flexWrap: "wrap", gap: 6 }]}>
        {!locked &&
          [5, 10]
            .filter((n) => n <= remaining)
            .map((n) => (
              <Pressable
                key={n}
                onPress={() => add(n)}
                accessibilityRole="button"
                accessibilityLabel={`Add ${n} units of ${product.name}`}
                style={({ pressed }) => [
                  ui.action,
                  ui.secondary,
                  { flexGrow: 1, minHeight: 44, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Text style={[ui.actionText, ui.secondaryText]}>+{n}</Text>
              </Pressable>
            ))}
        <Pressable
          accessibilityRole="button"
          onPress={locked || remaining <= 0 ? openCart : open}
          style={[ui.action, { flexGrow: 2, minHeight: 44 }]}
        >
          <Text style={ui.actionText}>
            {locked || remaining <= 0 ? "View cart" : "Choose quantity"}
          </Text>
        </Pressable>
      </View>
      {quantity > 0 && (
        <Pressable
          accessibilityRole="button"
          onPress={openCart}
          style={[
            ui.row,
            {
              borderTopWidth: 1,
              borderColor: ui.card.borderColor,
              paddingTop: 9,
              minHeight: 44,
            },
          ]}
        >
          <Ionicons name="cart" size={19} color={ui.brand.color} />
          <Text
            accessibilityLiveRegion="polite"
            style={[ui.label, { flex: 1 }]}
          >
            {quantity} in cart · {money(quantity * product.unitPricePaise)}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={ui.brand.color} />
        </Pressable>
      )}
    </View>
  );
}
