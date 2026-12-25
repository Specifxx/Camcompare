import ProductThumb from "@/components/ProductThumb";

/** A list page's head: its words, and three of its own products fanned beside them on wide windows (nothing narrower draws them). */
export default function ListHead({ fan = [], children }: { fan?: { slug: string; name: string }[]; children: React.ReactNode }) {
  const three = fan.slice(0, 3);
  return (
    <header className="list-head">
      <div className="list-words">{children}</div>
      {three.length === 3 && (
        <div className="list-fan" aria-hidden="true">
          {three.map((p) => (
            <ProductThumb key={p.slug} slug={p.slug} alt={p.name} />
          ))}
        </div>
      )}
    </header>
  );
}
