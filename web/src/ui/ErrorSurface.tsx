import { ApiError } from "../api/client";
import { ERROR_COPY } from "../copy/states";
import { Button } from "./Button";

type ErrorSurfaceProps = {
  error: unknown;
  onRetry?: () => void;
  onDismiss?: () => void;
};

export function ErrorSurface({ error, onRetry, onDismiss }: ErrorSurfaceProps) {
  const apiError = error instanceof ApiError ? error : null;
  const message = apiError?.message ?? ERROR_COPY.network;
  const retryable = apiError?.retryable ?? false;

  return (
    <section className="error-surface" role="alert">
      <p className="error-surface-message">{message}</p>
      <div className="error-surface-actions">
        {onRetry && <Button onClick={onRetry}>{retryable ? ERROR_COPY.retry : ERROR_COPY.fix}</Button>}
        {onDismiss && <Button tone="quiet" onClick={onDismiss}>{ERROR_COPY.dismiss}</Button>}
      </div>
    </section>
  );
}
