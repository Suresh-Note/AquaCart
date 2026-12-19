import { useState } from "react";
import { View } from "react-native";
import Shop from "../features/checkout/Shop";
import ServiceBookings from "../features/service-bookings/ServiceBookings";
import { Action } from "../features/auth/controls";
export default function CustomerNavigator({ uid }: { uid: string }) {
  const [service, show] = useState(false);
  return (
    <>
      <Action
        secondary
        title={service ? "Return to shopping" : "Service bookings"}
        onPress={() => show(!service)}
      />
      <View style={{ display: service ? "none" : "flex", gap: 14 }}>
        <Shop uid={uid} />
      </View>
      {service && <ServiceBookings uid={uid} />}
    </>
  );
}
