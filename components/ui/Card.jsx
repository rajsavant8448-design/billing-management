"use client";

import styles from "./Card.module.css";

export default function Card({
  children,
  className = "",
  padding = "md",
  hover = false,
  bordered = true,
  ...props
}) {
  const classNames = [
    styles.card,
    styles[`padding${padding.charAt(0).toUpperCase() + padding.slice(1)}`],
    hover && styles.hover,
    !bordered && styles.noBorder,
    className
  ].filter(Boolean).join(" ");

  return (
    <div className={classNames} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ children, className = "", action, ...props }) {
  return (
    <div className={`${styles.header} ${className}`} {...props}>
      <div>{children}</div>
      {action && <div className={styles.headerAction}>{action}</div>}
    </div>
  );
}

export function CardTitle({ children, className = "", subtitle, ...props }) {
  return (
    <div className={className} {...props}>
      <h3 className={styles.title}>{children}</h3>
      {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
    </div>
  );
}

export function CardContent({ children, className = "", ...props }) {
  return (
    <div className={`${styles.content} ${className}`} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ children, className = "", ...props }) {
  return (
    <div className={`${styles.footer} ${className}`} {...props}>
      {children}
    </div>
  );
}