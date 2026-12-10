"use client";

import styles from "./Badge.module.css";

const variantStyles = {
  default: styles.default,
  primary: styles.primary,
  success: styles.success,
  warning: styles.warning,
  error: styles.error,
  info: styles.info,
};

const sizeStyles = {
  sm: styles.sm,
  md: styles.md,
  lg: styles.lg,
};

export default function Badge({
  children,
  variant = "default",
  size = "md",
  className = "",
  dot = false,
  dotColor,
  ...props
}) {
  const classNames = [
    styles.badge,
    variantStyles[variant],
    sizeStyles[size],
    dot && styles.withDot,
    className
  ].filter(Boolean).join(" ");

  return (
    <span className={classNames} {...props}>
      {dot && (
        <span
          className={styles.dot}
          style={{ backgroundColor: dotColor || "currentColor" }}
          aria-hidden="true"
        ></span>
      )}
      {children}
    </span>
  );
}