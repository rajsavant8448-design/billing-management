"use client";

import { forwardRef, useId } from "react";
import styles from "./Input.module.css";

const Input = forwardRef(function Input({
  label,
  error,
  hint,
  required = false,
  disabled = false,
  fullWidth = true,
  leftIcon,
  rightIcon,
  className = "",
  id: providedId,
  type = "text",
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
      <div className={styles.inputWrapper}>
        {leftIcon && (
          <span className={styles.icon} aria-hidden="true">{leftIcon}</span>
        )}
        <input
          ref={ref}
          id={id}
          type={type}
          disabled={disabled}
          className={`${styles.input} ${hasError ? styles.inputError : ""} ${leftIcon ? styles.hasLeftIcon : ""} ${rightIcon ? styles.hasRightIcon : ""}`}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          aria-required={required}
          {...props}
        />
        {rightIcon && (
          <span className={styles.icon} aria-hidden="true">{rightIcon}</span>
        )}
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

Input.displayName = "Input";

export default Input;