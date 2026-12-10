"use client";

import { useRef, useEffect } from "react";
import styles from "./Chart.module.css";

export default function Chart({ data, labels, type = "line", height = 300, color = "var(--color-primary-600)", fill = true }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${height}px`;
    ctx.scale(dpr, dpr);

    drawChart(ctx, rect.width, height, data, labels, type, color, fill);

    const handleResize = () => {
      const newRect = canvas.parentElement.getBoundingClientRect();
      canvas.width = newRect.width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${newRect.width}px`;
      canvas.style.height = `${height}px`;
      ctx.scale(dpr, dpr);
      drawChart(ctx, newRect.width, height, data, labels, type, color, fill);
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [data, labels, type, height, color, fill]);

  return (
    <div className={styles.container} role="img" aria-label="Sales chart">
      <canvas ref={canvasRef} className={styles.canvas}></canvas>
    </div>
  );
}

function drawChart(ctx, width, height, data, labels, type, color, fill) {
  const padding = { top: 20, right: 20, bottom: 40, left: 50 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  if (data.length === 0) return;

  const maxValue = Math.max(...data, 0);
  const minValue = Math.min(...data, 0);
  const valueRange = maxValue - minValue || 1;

  const xStep = chartWidth / (data.length - 1 || 1);

  ctx.clearRect(0, 0, width, height);

  // Draw grid lines
  ctx.strokeStyle = "var(--border-light)";
  ctx.lineWidth = 1;
  ctx.beginPath();

  const gridLines = 5;
  for (let i = 0; i <= gridLines; i++) {
    const y = padding.top + (chartHeight / gridLines) * i;
    ctx.moveTo(padding.left, y);
    ctx.lineTo(padding.left + chartWidth, y);
  }
  ctx.stroke();

  // Draw Y-axis labels
  ctx.fillStyle = "var(--text-muted)";
  ctx.font = "11px Inter, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";

  for (let i = 0; i <= gridLines; i++) {
    const value = maxValue - (valueRange / gridLines) * i;
    const y = padding.top + (chartHeight / gridLines) * i;
    ctx.fillText(formatNumber(value), padding.left - 10, y);
  }

  // Draw X-axis labels
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const labelStep = Math.max(1, Math.ceil(labels.length / 8));

  labels.forEach((label, i) => {
    if (i % labelStep === 0 || i === labels.length - 1) {
      const x = padding.left + xStep * i;
      const y = padding.top + chartHeight + 8;
      ctx.fillText(label, x, y);
    }
  });

  // Draw chart
  const points = data.map((value, i) => ({
    x: padding.left + xStep * i,
    y: padding.top + chartHeight - ((value - minValue) / valueRange) * chartHeight,
  }));

  if (type === "line") {
    // Draw fill area
    if (fill) {
      const gradient = ctx.createLinearGradient(0, padding.top, 0, padding.top + chartHeight);
      gradient.addColorStop(0, hexToRgba(color, 0.15));
      gradient.addColorStop(1, hexToRgba(color, 0));

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(points[0].x, padding.top + chartHeight);

      points.forEach((p, i) => {
        if (i === 0) {
          ctx.lineTo(p.x, p.y);
        } else {
          const prev = points[i - 1];
          const cpX = (prev.x + p.x) / 2;
          ctx.bezierCurveTo(cpX, prev.y, cpX, p.y, p.x, p.y);
        }
      });

      ctx.lineTo(points[points.length - 1].x, padding.top + chartHeight);
      ctx.closePath();
      ctx.fill();
    }

    // Draw line
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();

    points.forEach((p, i) => {
      if (i === 0) {
        ctx.moveTo(p.x, p.y);
      } else {
        const prev = points[i - 1];
        const cpX = (prev.x + p.x) / 2;
        ctx.bezierCurveTo(cpX, prev.y, cpX, p.y, p.x, p.y);
      }
    });

    ctx.stroke();

    // Draw points
    ctx.fillStyle = color;
    points.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // White inner circle for points
    ctx.fillStyle = "var(--bg-primary)";
    points.forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (type === "bar") {
    const barWidth = Math.max(8, xStep * 0.6);
    ctx.fillStyle = color;

    points.forEach((p, i) => {
      const barHeight = padding.top + chartHeight - p.y;
      const x = p.x - barWidth / 2;
      ctx.fillRect(x, p.y, barWidth, barHeight);
    });
  }
}

function formatNumber(num) {
  if (num >= 10000000) return (num / 10000000).toFixed(1) + "Cr";
  if (num >= 100000) return (num / 100000).toFixed(1) + "L";
  if (num >= 1000) return (num / 1000).toFixed(1) + "K";
  return num.toFixed(0);
}

function hexToRgba(hex, alpha) {
  // Handle CSS variable colors
  if (hex.startsWith("var(")) {
    // For CSS variables, we'll use a fallback approach
    const r = 37, g = 99, b = 235; // --color-primary-600 fallback
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}