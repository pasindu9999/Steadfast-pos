import { useId, type ComponentProps } from 'react';

import { ERROR_TEXT, INPUT } from './styles';

type TextFieldProps = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error: string | null;
};

/** A labelled text input with its error underneath. */
export function TextField({ label, value, onChange, error, ...props }: TextFieldProps) {
  const errorId = useId();
  return (
    <div className="space-y-1">
      <label className="block">
        <span className="block font-semibold">{label}</span>
        <input
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error !== null}
          aria-describedby={error === null ? undefined : errorId}
          className={INPUT}
          {...props}
        />
      </label>
      {error !== null && (
        <p id={errorId} role="alert" className={ERROR_TEXT}>
          {error}
        </p>
      )}
    </div>
  );
}
