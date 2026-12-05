import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  startIcon?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, startIcon, className = '', id, ...props },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      {label ? (
        <label htmlFor={inputId} className="font-label text-label-md text-on-surface">
          {label}
        </label>
      ) : null}
      <div className="relative flex items-center">
        {startIcon ? (
          <span
            aria-hidden="true"
            className="absolute start-3 text-on-surface-subtle pointer-events-none flex items-center"
          >
            {startIcon}
          </span>
        ) : null}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          className={`w-full min-w-0 bg-surface border rounded-md py-2.5 pe-4 font-body text-body-md text-on-surface placeholder:text-on-surface-subtle transition-colors duration-state-change focus:outline-none focus:ring-1 ${
            startIcon ? 'ps-10' : 'ps-4'
          } ${
            error
              ? 'border-error focus:border-error focus:ring-error'
              : 'border-outline-subtle focus:border-primary focus:ring-primary'
          } ${className}`}
          {...props}
        />
      </div>
      {error ? (
        <span role="alert" className="font-body text-body-sm text-error">
          {error}
        </span>
      ) : hint ? (
        <span className="font-body text-body-sm text-on-surface-subtle">{hint}</span>
      ) : null}
    </div>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, className = '', id, ...props },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      {label ? (
        <label htmlFor={inputId} className="font-label text-label-md text-on-surface">
          {label}
        </label>
      ) : null}
      <textarea
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        className={`w-full min-w-0 bg-surface border rounded-md px-4 py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-subtle transition-colors duration-state-change focus:outline-none focus:ring-1 ${
          error
            ? 'border-error focus:border-error focus:ring-error'
            : 'border-outline-subtle focus:border-primary focus:ring-primary'
        } ${className}`}
        {...props}
      />
      {error ? (
        <span role="alert" className="font-body text-body-sm text-error">
          {error}
        </span>
      ) : null}
    </div>
  );
});
