"use client";

import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import styles from "./Toast.module.css";

let toastId = 0;
const toastListeners = new Set();

export function useToast() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const listener = (newToasts) => setToasts(newToasts);
    toastListeners.add(listener);
    return () => toastListeners.delete(listener);
  }, []);

  const notify = useCallback((toast) => {
    const id = ++toastId;
    const newToast = { id, ...toast };
    toastListeners.forEach(listener => {
      listener(prev => [...prev, newToast]);
    });
    return id;
  }, []);

  const dismiss = useCallback((id) => {
    toastListeners.forEach(listener => {
      listener(prev => prev.filter(t => t.id !== id));
    });
  }, []);

  return { toasts, notify, dismiss };
}

function ToastItem({ toast, onDismiss }) {
  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setExiting(true);
      setTimeout(() => {
        setVisible(false);
        onDismiss(toast.id);
      }, 200);
    }, toast.duration || 5000);

    return () => clearTimeout(timer);
  }, [toast.id, toast.duration, onDismiss]);

  if (!visible) return null;

  const variantClasses = {
    success: styles.success,
    error: styles.error,
    warning: styles.warning,
    info: styles.info,
    default: styles.default,
  };

  const icons = {
    success: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>,
    error: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>,
    warning: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>,
    info: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>,
    default: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>,
  };

  return (
    <div className={`${styles.toast} ${variantClasses[toast.variant || "default"]} ${exiting ? styles.exiting : ""} ${styles.entering}`} role="alert" aria-live="polite">
      <div className={styles.iconWrapper} aria-hidden="true">
        {icons[toast.variant || "default"]}
      </div>
      <div className={styles.content}>
        {toast.title && <div className={styles.title}>{toast.title}</div>}
        {toast.message && <div className={styles.message}>{toast.message}</div>}
      </div>
      <button className={styles.close} onClick={() => { setExiting(true); setTimeout(() => onDismiss(toast.id), 200); }} aria-label="Dismiss">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
      {toast.progress && <div className={styles.progress} style={{ width: `${toast.progress}%` }}></div>}
    </div>
  );
}

export function Toaster({ position = "top-right", className = "", ...props }) {
  const { toasts, dismiss } = useToast();

  const positionClasses = {
    "top-left": styles.topLeft,
    "top-right": styles.topRight,
    "bottom-left": styles.bottomLeft,
    "bottom-right": styles.bottomRight,
    "top-center": styles.topCenter,
    "bottom-center": styles.bottomCenter,
  };

  if (toasts.length === 0) return null;

  const container = (
    <div className={`${styles.container} ${positionClasses[position]} ${className}`} {...props} aria-live="polite" aria-label="Notifications">
      {toasts.map(toast => (
        <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
      ))}
    </div>
  );

  if (typeof window === "undefined") return null;

  return createPortal(container, document.body);
}

export function toast(message, options = {}) {
  const id = ++toastId;
  const newToast = { id, message, ...options };
  toastListeners.forEach(listener => {
    listener(prev => [...prev, newToast]);
  });
  return id;
}

toast.success = (message, options) => toast(message, { ...options, variant: "success" });
toast.error = (message, options) => toast(message, { ...options, variant: "error" });
toast.warning = (message, options) => toast(message, { ...options, variant: "warning" });
toast.info = (message, options) => toast(message, { ...options, variant: "info" });