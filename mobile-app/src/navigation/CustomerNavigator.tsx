import Shop, { type ShopProps } from "../features/checkout/Shop";
import ServiceBookings from "../features/service-bookings/ServiceBookings";
export default function CustomerNavigator(props: ShopProps) {
  return <Shop {...props} service={<ServiceBookings uid={props.uid} />} />;
}
