import Shop from "../features/checkout/Shop";
export default function DealerNavigator({ uid }: { uid: string }) {
  return <Shop uid={uid} wholesale />;
}
