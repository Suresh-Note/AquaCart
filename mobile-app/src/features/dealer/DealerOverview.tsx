import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View } from "react-native";
import { useTheme } from "../auth/controls";
import { money } from "../catalog/types";

type Overview = {
  businessName: string;
  units: number;
  total: number | null;
  orders: number | null;
  openOrders: () => void;
  openCart: () => void;
};

export function DealerOverview({
  businessName,
  units,
  total,
  orders,
  openOrders,
  openCart,
}: Overview) {
  const { ui } = useTheme();
  return (
    <View
      style={{
        backgroundColor: "#113556",
        borderRadius: 16,
        padding: 16,
        gap: 12,
      }}
    >
      <View style={[ui.row, { gap: 6 }]}>
        <Ionicons name="checkmark-circle" color="#6decd5" size={18} />
        <Text style={[ui.eyebrow, { color: "#90f5e4" }]}>Approved dealer</Text>
      </View>
      <Text
        accessibilityRole="header"
        style={[ui.title, { color: "white", fontSize: 22 }]}
      >
        {businessName}
      </Text>
      <View style={ui.row}>
        {[
          {
            label: "Orders",
            value: orders === null ? "View" : String(orders),
            press: openOrders,
          },
          {
            label: units === 1 ? "1 unit in cart" : units + " units in cart",
            value: total === null ? "View cart" : money(total),
            press: openCart,
          },
        ].map(({ label, value, press }) => (
          <Pressable
            key={label}
            onPress={press}
            accessibilityRole="button"
            style={({ pressed }) => ({
              flex: 1,
              padding: 11,
              borderRadius: 10,
              gap: 4,
              backgroundColor: pressed ? "#325f81" : "#204868",
            })}
          >
            <Text style={{ fontSize: 13, color: "#d2ebff" }}>{label}</Text>
            <View style={[ui.row, { gap: 2 }]}>
              <Text
                adjustsFontSizeToFit
                numberOfLines={1}
                style={{
                  flex: 1,
                  fontWeight: "700",
                  fontSize: 19,
                  color: "white",
                }}
              >
                {value}
              </Text>
              <Ionicons name="chevron-forward" color="#90f5e4" size={17} />
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
