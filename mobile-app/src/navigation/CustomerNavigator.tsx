import Shop from "../features/checkout/Shop";
import ServiceBookings from "../features/service-bookings/ServiceBookings";

export default function CustomerNavigator({ uid }: { uid: string }) {
  return <Shop uid={uid} service={<ServiceBookings uid={uid} />} />;
}
