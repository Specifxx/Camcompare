import CompareCameraPricesView, { compareCameraPricesMetadata } from "@/views/CompareCameraPricesView";

export const metadata = compareCameraPricesMetadata("us");
export default function Page() {
  return <CompareCameraPricesView market="us" />;
}
