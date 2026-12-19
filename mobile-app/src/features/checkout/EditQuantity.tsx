import { FormScroll } from "../../components/FormScroll";
import { useState } from "react";
import { Modal, View, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Action, Field, useTheme } from "../auth/controls";
import type { Product } from "../catalog/types";
export default function EditQuantity({
  product,
  quantity,
  change,
  disabled,
}: {
  product: Product;
  quantity: number;
  change: (n: number) => void;
  disabled: boolean;
}) {
  const { ui, motion } = useTheme();
  const [open, show] = useState(false),
    [draft, setDraft] = useState("");
  return (
    <>
      <Action
        secondary
        title={String(quantity) + " ⌄"}
        disabled={disabled}
        onPress={() => {
          setDraft(String(quantity));
          show(true);
        }}
      />
      <Modal
        visible={open}
        transparent
        animationType={motion ? "fade" : "none"}
        onRequestClose={() => show(false)}
      >
        <SafeAreaView
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.45)",
            justifyContent: "center",
            padding: 18,
          }}
        >
          <FormScroll
            contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
          >
            <View style={ui.card}>
              <Text style={ui.body}>{product.name}</Text>
              <Field
                label={`Quantity (1–${product.maxQuantity})`}
                value={draft}
                onChangeText={setDraft}
                keyboardType="number-pad"
                selectTextOnFocus
              />
              <Action
                title="Update cart quantity"
                disabled={
                  !/^\d+$/.test(draft) ||
                  Number(draft) < 1 ||
                  Number(draft) > product.maxQuantity
                }
                onPress={() => {
                  change(Number(draft));
                  show(false);
                }}
              />
              <Action title="Cancel" secondary onPress={() => show(false)} />
            </View>
          </FormScroll>
        </SafeAreaView>
      </Modal>
    </>
  );
}
