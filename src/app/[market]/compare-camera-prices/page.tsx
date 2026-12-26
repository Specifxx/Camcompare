import CompareCameraPricesView, { compareCameraPricesMetadata } from "@/views/CompareCameraPricesView";
import { marketParam } from "../market";

export const dynamicParams = false; // see ../page.tsx

type P = { params: { market: string } };
export const generateMetadata = ({ params }: P) => compareCameraPricesMetadata(marketParam(params));
export default function Page({ params }: P) {
  return <CompareCameraPricesView market={marketParam(params)} />;
}
