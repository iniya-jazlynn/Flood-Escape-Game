// js/main.js — Application Entry Point
(function () {
  window.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) return;
    const game = new window.FloodEscape.Game(canvas);
    window.FloodEscape.instance = game;
    game.start();
  });
})();
