import type {ReactNode} from 'react';

export function EmptyState({
  title,
  message = 'Nothing to show yet.',
  action,
}: {
  title?: string;
  message?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      {title && <h3>{title}</h3>}
      <p>{message}</p>
      {action && <div className="actions">{action}</div>}
    </div>
  );
}
