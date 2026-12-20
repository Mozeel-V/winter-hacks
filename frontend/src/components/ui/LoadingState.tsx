export function LoadingState({message = 'Gathering the latest picture…'}: {message?: string}) {
  return (
    <p className="loading-state" role="status">
      {message}
    </p>
  );
}
