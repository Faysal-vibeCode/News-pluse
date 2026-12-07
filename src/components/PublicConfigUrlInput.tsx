import { useId, useState } from 'react';
import { normalizePublicConfigUrl, PUBLIC_CONFIG_URL_ERROR } from '../utils/publicConfigUrl';

interface PublicConfigUrlInputProps {
  value: string;
  onCommit: (value: string) => void;
  placeholder?: string;
  readOnly?: boolean;
}

export function PublicConfigUrlInput({ value, onCommit, placeholder, readOnly = false }: PublicConfigUrlInputProps) {
  const errorId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const showError = invalid && !readOnly;

  function commit(raw: string) {
    if (readOnly) return;
    const url = normalizePublicConfigUrl(raw);
    if (url === null) {
      setInvalid(true);
      return;
    }
    if (url !== value) onCommit(url);
    setDraft(null);
    setInvalid(false);
  }

  return (
    <>
      <input
        type="url"
        value={readOnly ? value : draft ?? value}
        placeholder={placeholder}
        readOnly={readOnly}
        aria-invalid={showError || undefined}
        aria-describedby={showError ? errorId : undefined}
        onBlur={(event) => commit(event.currentTarget.value)}
        onChange={(event) => {
          setDraft(event.currentTarget.value);
          setInvalid(false);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
        className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
      />
      {showError && <span id={errorId} role="alert" className="font-body text-body-sm text-light-error">{PUBLIC_CONFIG_URL_ERROR}</span>}
    </>
  );
}
