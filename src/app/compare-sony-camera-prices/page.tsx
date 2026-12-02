import CompareCameraPricesView, { compareCameraPricesMetadata } from "@/views/CompareCameraPricesView";

export const metadata = compareCameraPricesMetadata("us", "sony");
export default function Page() {
  return <CompareCameraPricesView market="us" brandSlug="sony" />;
}
