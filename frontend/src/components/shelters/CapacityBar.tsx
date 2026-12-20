export function CapacityBar({quota, held, arrived}: {quota: number; held: number; arrived: number}) {
  const safeQuota = Math.max(quota, 0);
  const heldWidth = safeQuota ? Math.min(100, (held / safeQuota) * 100) : 0;
  const arrivedWidth = safeQuota ? Math.min(100 - heldWidth, (arrived / safeQuota) * 100) : 0;
  const remaining = Math.max(0, quota - held - arrived);
  return (
    <div>
      <div className="capacity" role="img" aria-label={`${remaining} remaining of ${quota} confirmed places`}>
        <i style={{width: `${heldWidth}%`, background: 'var(--clay)'}} />
        <i style={{width: `${arrivedWidth}%`, background: 'var(--sage)'}} />
      </div>
      <div className="capacity-labels">
        <span>
          <strong>{remaining}</strong> remaining
        </span>
        <span>
          <strong>{held}</strong> held
        </span>
        <span>
          <strong>{arrived}</strong> arrived
        </span>
        <span>of {quota} confirmed</span>
      </div>
    </div>
  );
}
