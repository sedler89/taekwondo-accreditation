import React from "react";

type BadgeProps = {
  count: number;
};

function Badge({ count }: BadgeProps) {
  if (count === 0) return null;

  const displayCount = count > 99 ? "99+" : count.toString();

  return (
    <span
      style={{
        position: "absolute",
        top: "-6px",
        right: "-6px",
        background: "#EF4444",
        color: "#FFFFFF",
        fontSize: "0.65rem",
        fontWeight: "700",
        padding: "2px 6px",
        borderRadius: "10px",
        minWidth: "18px",
        height: "18px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: "0 2px 4px rgba(0, 0, 0, 0.2)",
      }}
    >
      {displayCount}
    </span>
  );
}

export default Badge;
