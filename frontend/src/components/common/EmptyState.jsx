import { Inbox } from 'lucide-react';

export default function EmptyState({ message = 'No incidents found.', actionLabel, onAction }) {
  return (
    <div className="state-box" role="status">
      <Inbox size={40} aria-hidden="true" className="state-icon" />
      <p>{message}</p>
      {actionLabel && onAction && (
        <button type="button" className="btn btn-primary" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
