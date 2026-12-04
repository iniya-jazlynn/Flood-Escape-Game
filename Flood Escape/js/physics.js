// js/physics.js — Delta-time utilities & collision geometry helpers
window.FloodEscape = window.FloodEscape || {};

(function (FE) {
  const Physics = {
    clamp(val, min, max) {
      return Math.max(min, Math.min(max, val));
    },

    lerp(a, b, t) {
      return a + (b - a) * t;
    },

    aabbOverlap(a, b) {
      return (
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y
      );
    },

    circleRectOverlap(cx, cy, r, rect) {
      const closestX = Physics.clamp(cx, rect.x, rect.x + rect.w);
      const closestY = Physics.clamp(cy, rect.y, rect.y + rect.h);
      const dx = cx - closestX;
      const dy = cy - closestY;
      return dx * dx + dy * dy <= r * r;
    },

    pointInRect(px, py, rect) {
      return (
        px >= rect.x &&
        px <= rect.x + rect.w &&
        py >= rect.y &&
        py <= rect.y + rect.h
      );
    }
  };

  FE.Physics = Physics;
})(window.FloodEscape);
