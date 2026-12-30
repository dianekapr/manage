import { Badge, Money, Section } from "./ui";

export function EvaluationResult({ result, recommendation }) {
  const rows = [
    ["Estimated HPP", <Money key="h" value={result.estimatedHpp} />],
    ["Estimated net profit", <Money key="p" value={result.estimatedNetProfit} />],
    ["Estimated ROI", result.estimatedRoi === null ? "—" : `${result.estimatedRoi}%`],
    ["Highest price that still works", <Money key="m" value={result.maxSellerPrice} />],
  ];
  return (
    <Section title="Evaluation">
      <p className="mb-3 flex flex-wrap items-center gap-2">
        <Badge value={recommendation} />
        {result.meetsDemand === true && <Badge>High demand</Badge>}
        {result.meetsDemand === false && <Badge>Low demand</Badge>}
      </p>
      <dl className="grid gap-2 sm:grid-cols-4">
        {rows.map(([term, value]) => (
          <div key={term}>
            <dt className="text-xs text-muted">{term}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-3 list-disc pl-5 text-sm">
        {[...result.reasons, ...(result.warnings ?? [])].map((reason) => <li key={reason}>{reason}</li>)}
      </ul>
    </Section>
  );
}
