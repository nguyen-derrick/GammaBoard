import { formatDollars } from "@/lib/gex";
import type { MarketView } from "@/lib/heatmap";
import { formatLevel } from "@/lib/levels";

/** Every strike in the data, as plain numbers. */
export function PullTable({ view }: { view: MarketView }) {
  const { callWall, putWall } = view.profile;
  return (
    <details className="gb-more">
      <summary>View Every Price as a Table</summary>
      <div className="mt-2 max-h-[320px] overflow-auto rounded-xl border border-edge" tabIndex={0} role="region" aria-label="Pull at Every Price">
        <table className="gb-table">
          <thead><tr><th scope="col">Price</th><th scope="col">Pull</th><th scope="col">Open Calls</th><th scope="col">Open Puts</th></tr></thead>
          <tbody>
            {[...view.heat].reverse().map(({ strike, total }) => (
              <tr key={strike} style={{ fontWeight: strike === callWall || strike === putWall ? 650 : undefined }}>
                <td>{formatLevel(strike)}</td>
                <td className={total.gex >= 0 ? "text-pos" : "text-neg"}>{formatDollars(total.gex)}</td>
                <td>{total.callOi.toLocaleString("en-US")}</td>
                <td>{total.putOi.toLocaleString("en-US")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
