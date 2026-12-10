"use client";

import { forwardRef, useId } from "react";
import styles from "./Select.module.css";

const Select = forwardRef(function Select({
  label,
  error,
  hint,
  required = false,
  disabled = false,
  fullWidth = true,
  placeholder,
  options = [],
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
      <div className={styles.selectWrapper}>
        <select
          ref={ref}
          id={id}
          disabled={disabled}
          className={`${styles.select} ${hasError ? styles.selectError : ""}`}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          aria-required={required}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <span className={styles.chevron} aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="6 9 12 15 18 9"></polyline>
          </svg>
        </span>
      </div>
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

Select.displayName = "Select";

export default Select;