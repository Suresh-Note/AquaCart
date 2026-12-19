import Shop, { type ShopProps } from "../features/checkout/Shop";
export default function DealerNavigator(props: ShopProps) {
  return <Shop {...props} wholesale />;
}
