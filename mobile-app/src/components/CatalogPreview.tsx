import { Image, StyleSheet, Text, View } from "react-native";
import { sampleProduct as product } from "../features/catalog/sampleProduct";

export default function CatalogPreview({
  wholesale = false,
}: {
  wholesale?: boolean;
}) {
  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>
        {wholesale ? "Dealer catalog" : "Customer catalog"}
      </Text>
      <View style={styles.card}>
        <Image
          source={product.image}
          accessibilityLabel="White spun sediment filter cartridge"
          resizeMode="contain"
          style={styles.photo}
        />
        <View style={styles.details}>
          <Text style={styles.category}>{product.category}</Text>
          <Text style={styles.name}>{product.name}</Text>
          <Text style={styles.spec}>{product.specification}</Text>
          <View style={styles.priceRow}>
            <Text style={styles.price}>
              {wholesale ? "₹" + product.wholesale : "₹" + product.retail}
            </Text>
            <Text style={styles.spec}>
              {wholesale ? "Wholesale / unit" : "Retail / unit"}
            </Text>
          </View>
        </View>
      </View>
      <Text style={styles.note}>Sample product and pricing</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 15 },
  title: {
    fontSize: 31,
    fontWeight: "700",
    color: "#102e32",
    letterSpacing: -1,
  },
  card: {
    borderRadius: 20,
    overflow: "hidden",
    borderColor: "#d3dfdc",
    borderWidth: 1,
    backgroundColor: "#fff",
  },
  photo: { width: "100%", height: 210, backgroundColor: "white" },
  details: { padding: 19, borderTopWidth: 1, borderColor: "#e3eae7", gap: 6 },
  category: { color: "#176657", fontSize: 13, fontWeight: "600" },
  name: { fontSize: 23, fontWeight: "700", color: "#132e31" },
  spec: { fontSize: 14, color: "#526965" },
  priceRow: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "baseline",
    gap: 10,
  },
  price: { fontSize: 30, color: "#105b50", fontWeight: "700" },
  note: { color: "#546c67", fontSize: 13 },
});
