/** The player's authorized cash only. Each draft stands alone until saved. */
export function SpendPreview({
  cash,
  amount,
  bid = false,
  floor,
  limit,
}: {
  cash: number | undefined;
  amount: number | undefined;
  bid?: boolean;
  floor?: number;
  limit?: number;
}) {
  if (cash === undefined) return null;
  const balance = amount === undefined ? undefined : cash - amount;
  return (
    <div className="pg-spend-preview" aria-live="polite" aria-atomic="true">
      {floor !== undefined && <span>最低 {floor} E</span>}
      {limit !== undefined && <span>最多 {limit} 份</span>}
      {balance === undefined ? (
        <span className="pg-warning">请核对{bid ? '报价' : '数量'}</span>
      ) : balance < 0 ? (
        <strong className="pg-warning">还差 {Math.abs(balance)} E</strong>
      ) : (
        <span>
          {bid ? '竞得后余' : '支付后余'} <strong>{balance} E</strong>
        </span>
      )}
    </div>
  );
}
