import {Icon} from './Icon';

export function ErrorState({error}: {error: unknown}) {
  if (!error) return null;
  return (
    <p className="error" role="alert">
      <Icon name="warning" size={17} />
      <span>{error instanceof Error ? error.message : String(error)}</span>
    </p>
  );
}
