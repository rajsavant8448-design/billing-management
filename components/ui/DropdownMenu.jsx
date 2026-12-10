"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import styles from "./DropdownMenu.module.css";

export default function DropdownMenu({
  trigger,
  items = [],
  align = "right",
  className = "",
  onSelect,
  closeOnSelect = true,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);

  const getEnabledItems = useCallback(() => items.filter(item => !item.disabled), [items]);
  const enabledItems = useMemo(() => getEnabledItems(), [getEnabledItems]);

  const handleKeyDown = useCallback((event) => {
    if (!isOpen) {
      if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown") {
        event.preventDefault();
        setIsOpen(true);
        setFocusedIndex(0);
      }
      return;
    }

    const maxIndex = enabledItems.length - 1;

    switch (event.key) {
      case "Escape":
        event.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
        break;
      case "ArrowDown":
        event.preventDefault();
        setFocusedIndex(prev => Math.min(prev + 1, maxIndex));
        break;
      case "ArrowUp":
        event.preventDefault();
        setFocusedIndex(prev => Math.max(prev - 1, 0));
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        if (focusedIndex >= 0 && enabledItems[focusedIndex]) {
          const item = enabledItems[focusedIndex];
          onSelect?.(item);
          if (closeOnSelect) setIsOpen(false);
        }
        break;
      case "Tab":
        setIsOpen(false);
        break;
    }
  }, [isOpen, enabledItems, focusedIndex, onSelect, closeOnSelect]);

  const handleItemClick = useCallback((item) => {
    if (item.disabled) return;
    onSelect?.(item);
    if (closeOnSelect) setIsOpen(false);
  }, [onSelect, closeOnSelect]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target) &&
          triggerRef.current && !triggerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen) {
      const itemElements = dropdownRef.current?.querySelectorAll(`[role="menuitem"]:not([aria-disabled="true"])`);
      if (itemElements && focusedIndex >= 0) {
        itemElements[focusedIndex]?.focus();
      }
    }
  }, [isOpen, focusedIndex]);

  const dropdownContent = (
    <div
      ref={dropdownRef}
      className={`${styles.dropdown} ${isOpen ? styles.open : ""} ${align === "right" ? styles.alignRight : styles.alignLeft} ${className}`}
      role="menu"
      onKeyDown={handleKeyDown}
    >
      <div className={styles.arrow} aria-hidden="true"></div>
      <div className={styles.content} role="none">
        {enabledItems.map((item, index) => {
          const isEnabled = !item.disabled;
          return (
            <button
              key={item.key || index}
              role="menuitem"
              tabIndex={isOpen && isEnabled && index === focusedIndex ? 0 : -1}
              className={`${styles.item} ${item.className || ""} ${!isEnabled ? styles.disabled : ""} ${item.danger ? styles.danger : ""}`}
              onClick={() => handleItemClick(item)}
              disabled={!isEnabled}
              aria-disabled={!isEnabled}
            >
              {item.icon && <span className={styles.itemIcon} aria-hidden="true">{item.icon}</span>}
              <span className={styles.itemLabel}>{item.label}</span>
              {item.shortcut && <span className={styles.itemShortcut}>{item.shortcut}</span>}
            </button>
          );
        })}
        {items.length === 0 && (
          <div className={styles.empty} role="none">No options</div>
        )}
      </div>
    </div>
  );

  return (
    <div className={styles.wrapper} onKeyDown={handleKeyDown}>
      <div
        ref={triggerRef}
        className={styles.trigger}
        onClick={() => setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
        aria-haspopup="menu"
        aria-expanded={isOpen}
      >
        {trigger}
      </div>
      {typeof window !== "undefined" && createPortal(dropdownContent, document.body)}
    </div>
  );
}