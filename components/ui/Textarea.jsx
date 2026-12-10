"use client";

import { forwardRef, useId } from "react";
import styles from "./Textarea.module.css";

const Textarea = forwardRef(function Textarea({
  label,
  error,
  hint,
  required = false,
  disabled = false,
  fullWidth = true,
  rows = 3,
  className = "",
  id: providedId,
  ...props
}, ref) {
  const generatedId = useId();
  const id = providedId || generatedId;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const hasError = !!error;
  const describedBy = [hasError && errorId, hint && hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={`${styles.wrapper} ${fullWidth ? styles.fullWidth : ""} ${className}`}>
      {label && (
        <label htmlFor={id} className={styles.label}>
          {label}
          {required && <span className={styles.required} aria-hidden="true">*</span>}
        </label>
      )}
      <textarea
        ref={ref}
        id={id}
        rows={rows}
        disabled={disabled}
        className={`${styles.textarea} ${hasError ? styles.textareaError : ""}`}
        aria-invalid={hasError}
        aria-describedby={describedBy}
        aria-required={required}
        {...props}
      />
      {hasError && (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      )}
      {hint && !hasError && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
    </div>
  );
});

Textarea.displayName = "Textarea";

export default Textarea;