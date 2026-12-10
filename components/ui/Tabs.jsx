"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import styles from "./Tabs.module.css";

export default function Tabs({
  tabs = [],
  defaultTab,
  onChange,
  variant = "line",
  className = "",
  fullWidth = false,
  ...props
}) {
  const [activeTab, setActiveTab] = useState(defaultTab || tabs[0]?.value);
  const tabsRef = useRef(null);
  const indicatorRef = useRef(null);

  const updateIndicator = useCallback(() => {
    if (variant !== "line" || !tabsRef.current || !indicatorRef.current) return;

    const activeButton = tabsRef.current.querySelector(`[data-tab="${activeTab}"]`);
    if (activeButton) {
      const { offsetLeft, offsetWidth } = activeButton;
      indicatorRef.current.style.transform = `translateX(${offsetLeft}px)`;
      indicatorRef.current.style.width = `${offsetWidth}px`;
    }
  }, [activeTab, variant]);

  useEffect(() => {
    updateIndicator();
  }, [updateIndicator]);

  const handleTabClick = (tabValue) => {
    setActiveTab(tabValue);
    onChange?.(tabValue);
  };

  const handleKeyDown = (event, tabValue) => {
    const tabValues = tabs.map(t => t.value);
    const currentIndex = tabValues.indexOf(tabValue);

    switch (event.key) {
      case "ArrowRight":
        event.preventDefault();
        const nextIndex = (currentIndex + 1) % tabValues.length;
        handleTabClick(tabValues[nextIndex]);
        break;
      case "ArrowLeft":
        event.preventDefault();
        const prevIndex = (currentIndex - 1 + tabValues.length) % tabValues.length;
        handleTabClick(tabValues[prevIndex]);
        break;
      case "Home":
        event.preventDefault();
        handleTabClick(tabValues[0]);
        break;
      case "End":
        event.preventDefault();
        handleTabClick(tabValues[tabValues.length - 1]);
        break;
    }
  };

  return (
    <div className={`${styles.tabs} ${styles[variant]} ${fullWidth ? styles.fullWidth : ""} ${className}`} {...props}>
      <div
        ref={tabsRef}
        className={styles.tabList}
        role="tablist"
        aria-orientation="horizontal"
      >
        {variant === "line" && (
          <div ref={indicatorRef} className={styles.indicator} aria-hidden="true"></div>
        )}
        {tabs.map((tab) => (
          <button
            key={tab.value}
            role="tab"
            id={`tab-${tab.value}`}
            aria-controls={`panel-${tab.value}`}
            aria-selected={activeTab === tab.value}
            aria-disabled={tab.disabled}
            tabIndex={activeTab === tab.value ? 0 : -1}
            className={`${styles.tab} ${activeTab === tab.value ? styles.active : ""} ${tab.disabled ? styles.disabled : ""}`}
            data-tab={tab.value}
            onClick={() => !tab.disabled && handleTabClick(tab.value)}
            onKeyDown={(e) => handleKeyDown(e, tab.value)}
            disabled={tab.disabled}
          >
            {tab.icon && <span className={styles.tabIcon} aria-hidden="true">{tab.icon}</span>}
            <span className={styles.tabLabel}>{tab.label}</span>
            {tab.badge && <span className={styles.tabBadge}>{tab.badge}</span>}
          </button>
        ))}
      </div>
      <div className={styles.panels}>
        {tabs.map((tab) => (
          <div
            key={tab.value}
            role="tabpanel"
            id={`panel-${tab.value}`}
            aria-labelledby={`tab-${tab.value}`}
            hidden={activeTab !== tab.value}
            className={styles.panel}
          >
            {activeTab === tab.value && tab.content}
          </div>
        ))}
      </div>
    </div>
  );
}