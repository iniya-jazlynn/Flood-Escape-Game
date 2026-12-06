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
    },

    pointSegmentDistSq(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq === 0) {
        return (px - x1) * (px - x1) + (py - y1) * (py - y1);
      }
      const t = Physics.clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
      const projX = x1 + t * dx;
      const projY = y1 + t * dy;
      return (px - projX) * (px - projX) + (py - projY) * (py - projY);
    },

    segmentIntersectsRect(x1, y1, x2, y2, rect) {
      let t0 = 0;
      let t1 = 1;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const p = [-dx, dx, -dy, dy];
      const q = [x1 - rect.x, rect.x + rect.w - x1, y1 - rect.y, rect.y + rect.h - y1];
      for (let i = 0; i < 4; i++) {
        if (p[i] === 0) {
          if (q[i] < 0) return false;
        } else {
          const t = q[i] / p[i];
          if (p[i] < 0) {
            if (t > t1) return false;
            if (t > t0) t0 = t;
          } else {
            if (t < t0) return false;
            if (t < t1) t1 = t;
          }
        }
      }
      return t0 <= t1;
    },

    capsuleRectOverlap(x1, y1, x2, y2, r, rect) {
      if (Physics.segmentIntersectsRect(x1, y1, x2, y2, rect)) return true;
      if (Physics.circleRectOverlap(x1, y1, r, rect)) return true;
      if (Physics.circleRectOverlap(x2, y2, r, rect)) return true;
      const rSq = r * r;
      const xRight = rect.x + rect.w;
      const yBottom = rect.y + rect.h;
      return (
        Physics.pointSegmentDistSq(rect.x, rect.y, x1, y1, x2, y2) <= rSq ||
        Physics.pointSegmentDistSq(xRight, rect.y, x1, y1, x2, y2) <= rSq ||
        Physics.pointSegmentDistSq(rect.x, yBottom, x1, y1, x2, y2) <= rSq ||
        Physics.pointSegmentDistSq(xRight, yBottom, x1, y1, x2, y2) <= rSq
      );
    }
  };

  FE.Physics = Physics;
})(window.FloodEscape);
