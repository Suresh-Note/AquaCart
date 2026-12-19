import Shop, { type ShopProps } from "../features/checkout/Shop";
export default function DealerNavigator({
  businessName,
  ...props
}: ShopProps & { businessName: string }) {
  return <Shop {...props} dealer={{ businessName }} />;
}
