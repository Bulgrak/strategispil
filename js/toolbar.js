// The stone slab with buttons in the upper right corner. It is in the same place in each game.

const SLAB = { x: 577, y: -20 }, HIGH = 37;
// number: which of the toolbar's pictures it is, counted from the one of the slab. A button's picture shows it three
// times side by side: as usual, pressed, and grey.
const BUTTONS = {
  leave: { number: 6, x: 587, y: 7, width: 39 },
  rules: { number: 1, x: 587, y: 48, width: 39 },
  video: { number: 2, x: 587, y: 89, width: 39 },
  back: { number: 3, x: 587, y: 130, width: 20 },
  forward: { number: 4, x: 607, y: 130, width: 20 },
  play: { number: 5, x: 587, y: 171, width: 39 },
};
const USUAL = 0, PRESSED = 1, GREY = 2;
const NEAR = 6;                      // how far beside a button a click still counts; fingers aren't exact

export class Toolbar {
  // may(button): whether it can be used now. slab: the picture of the slab, which those of the buttons follow. light:
  // the picture that is drawn on a button that somebody points to.
  constructor({ clock }, may, { slab, light }) {
    Object.assign(this, { clock, may, slab, light, pressed: null, lit: null });
    this.darken = () => {};
  }

  // Lets a button light up for a while.
  pointTo(button, ms) {
    this.darken();
    this.lit = button;
    this.darken = this.clock.after(ms, () => { this.lit = null; });
  }

  // The button at a point of the picture, or null. Grey ones don't count.
  at(x, y) {
    let found = null, least = NEAR;
    for (const [name, button] of Object.entries(BUTTONS)) {
      const away = Math.max(button.x - x, x - button.x - button.width, button.y - y, y - button.y - HIGH);
      if (away <= least) { least = away; found = name; }
    }
    return found && this.may(found) ? found : null;
  }

  // Whether a click there is meant for the toolbar, even if it hits no button.
  covers(x, y) { return x >= SLAB.x && y < BUTTONS.play.y + HIGH + NEAR; }

  parts() {
    const { slab, light, lit } = this, parts = [{ picture: slab, ...SLAB }];
    for (const [name, { number, x, y, width }] of Object.entries(BUTTONS)) {
      const look = !this.may(name) ? GREY : this.pressed === name ? PRESSED : USUAL;
      parts.push({ picture: slab + number, x, y, from: look * width, width });
    }
    if (lit) {
      const { x, y } = BUTTONS[lit];
      parts.push({ picture: light, x: x + 1, y: y + 1 });
    }
    return parts;
  }
}
