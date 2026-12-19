import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Modal, Text, View, Linking } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { Action, Field, useTheme } from "../auth/controls";
import { apiOrigin } from "../../lib/api";
import type { Point } from "../catalog/types";
export default function DeliveryForm({
  text,
  point,
  changeText,
  choose,
}: {
  text: string;
  point: Point | null;
  changeText: (v: string) => void;
  choose: (v: Point) => void;
}) {
  const { ui, motion } = useTheme();
  const [open, setOpen] = useState(false),
    [draft, setDraft] = useState<Point | null>(null),
    [error, setError] = useState(""),
    [load, setLoad] = useState(0);
  const mapUrl =
    apiOrigin() +
    "/delivery-map" +
    (point ? "?lat=" + point.latitude + "&lng=" + point.longitude : "");
  return (
    <View style={ui.card}>
      <View style={ui.row}>
        <Ionicons name="location-outline" color={ui.brand.color} size={21} />
        <Text style={[ui.title, { fontSize: 18 }]}>Delivery address</Text>
      </View>
      <Field
        label="House, street, city and PIN code"
        value={text}
        onChangeText={changeText}
        maxLength={300}
        multiline
      />
      {point && (
        <Text style={ui.body}>
          Map pin · {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}
        </Text>
      )}
      <Action
        secondary
        title={point ? "Move delivery pin" : "Choose location on map"}
        onPress={() => {
          setDraft(point);
          setError("");
          setOpen(true);
        }}
      />
      <Modal
        visible={open}
        animationType={motion ? "slide" : "none"}
        onRequestClose={() => setOpen(false)}
      >
        <SafeAreaView style={ui.screen}>
          {open && (
            <WebView
              key={load}
              style={{ flex: 1 }}
              source={{ uri: mapUrl }}
              applicationNameForUserAgent="AquaCart/1.0"
              setSupportMultipleWindows={false}
              onShouldStartLoadWithRequest={(req) => {
                if (req.url === mapUrl || req.url === "about:blank")
                  return true;
                if (
                  req.url.startsWith("https://www.openstreetmap.org/copyright")
                )
                  void Linking.openURL(req.url).catch(() => {});
                return false;
              }}
              onError={() =>
                setError(
                  "Could not open the map. Check the connection and retry.",
                )
              }
              onMessage={(event) => {
                try {
                  const p = JSON.parse(event.nativeEvent.data);
                  if (
                    Number.isFinite(p.latitude) &&
                    Math.abs(p.latitude) <= 90 &&
                    Number.isFinite(p.longitude) &&
                    Math.abs(p.longitude) <= 180
                  )
                    setDraft({ latitude: p.latitude, longitude: p.longitude });
                } catch {}
              }}
            />
          )}
          <View style={{ padding: 12, gap: 8 }}>
            {error && (
              <>
                <Text style={ui.error}>{error}</Text>
                <Action
                  title="Retry map"
                  onPress={() => {
                    setError("");
                    setLoad((n) => n + 1);
                  }}
                />
              </>
            )}
            <Action
              title="Use this pin"
              disabled={!draft}
              onPress={() => {
                if (draft) choose(draft);
                setOpen(false);
              }}
            />
            <Action secondary title="Cancel" onPress={() => setOpen(false)} />
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}
