import CompareCameraPricesView, { compareCameraPricesMetadata } from "@/views/CompareCameraPricesView";

export const metadata = compareCameraPricesMetadata("us", "canon");
export default function Page() {
  return <CompareCameraPricesView market="us" brandSlug="canon" />;
}
