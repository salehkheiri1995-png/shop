"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[GlobalError]", error);
  }, [error]);

  return (
    <html lang="fa" dir="rtl">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          backgroundColor: "#f8fafc",
          color: "#0f172a",
          fontFamily: "Tahoma, system-ui, sans-serif",
        }}
      >
        <div
          style={{
            backgroundColor: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "24px",
            padding: "32px",
            maxWidth: "420px",
            width: "100%",
            textAlign: "center",
            boxShadow: "0 4px 20px rgba(15,23,42,0.06)",
          }}
        >
          <h1 style={{ fontSize: "20px", fontWeight: 900, margin: "0 0 10px" }}>خطای غیرمنتظره رخ داد</h1>
          <p style={{ fontSize: "13px", color: "#475569", lineHeight: 1.8, margin: "0 0 20px" }}>
            لطفاً صفحه را مجدداً بارگذاری کنید.
            {error.digest && (
              <span style={{ display: "block", marginTop: "8px", fontSize: "11px", color: "#94a3b8" }} dir="ltr">
                ID: {error.digest}
              </span>
            )}
          </p>
          <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                backgroundColor: "#18181b",
                color: "#ffffff",
                border: "none",
                borderRadius: "12px",
                padding: "10px 20px",
                fontSize: "13px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              تلاش مجدد
            </button>
            <a
              href="/"
              style={{
                backgroundColor: "#ffffff",
                color: "#334155",
                border: "1px solid #cbd5e1",
                borderRadius: "12px",
                padding: "10px 20px",
                fontSize: "13px",
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              صفحه اصلی
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
