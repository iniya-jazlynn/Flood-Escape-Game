// js/inputManager.js — Responsive keyboard input manager without duplicate listeners
window.FloodEscape = window.FloodEscape || {};

(function (FE) {
  const PREVENT_SCROLL_CODES = new Set([
    'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'
  ]);

  class InputManager {
    constructor() {
      this.down = new Set();
      this.justPressed = new Set();
      this.justReleased = new Set();

      this._onKeyDown = this._handleKeyDown.bind(this);
      this._onKeyUp = this._handleKeyUp.bind(this);
      this._onBlur = this.clearAll.bind(this);

      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      window.addEventListener('blur', this._onBlur);
    }

    _handleKeyDown(e) {
      if (PREVENT_SCROLL_CODES.has(e.code)) {
        e.preventDefault();
      }
      if (!this.down.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.down.add(e.code);
    }

    _handleKeyUp(e) {
      if (this.down.has(e.code)) {
        this.justReleased.add(e.code);
      }
      this.down.delete(e.code);
    }

    isDown(code) {
      return this.down.has(code);
    }

    wasPressed(code) {
      return this.justPressed.has(code);
    }

    wasReleased(code) {
      return this.justReleased.has(code);
    }

    isLeft() {
      return this.down.has('KeyA') || this.down.has('ArrowLeft');
    }

    isRight() {
      return this.down.has('KeyD') || this.down.has('ArrowRight');
    }

    isUp() {
      return this.down.has('KeyW') || this.down.has('ArrowUp');
    }

    isDownDir() {
      return this.down.has('KeyS') || this.down.has('ArrowDown');
    }

    isJumpHeld() {
      return this.down.has('Space');
    }

    wasJumpPressed() {
      return this.justPressed.has('Space');
    }

    wasPausePressed() {
      return this.justPressed.has('Escape');
    }

    wasRestartPressed() {
      return this.justPressed.has('KeyR');
    }

    endFrame() {
      this.justPressed.clear();
      this.justReleased.clear();
    }

    clearAll() {
      this.down.clear();
      this.justPressed.clear();
      this.justReleased.clear();
    }

    destroy() {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      window.removeEventListener('blur', this._onBlur);
    }
  }

  FE.InputManager = InputManager;
})(window.FloodEscape);
