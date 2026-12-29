// The stone slabs with buttons that appear over the board: the choices before a game, and the question whether to
// save it. What they look like is different in each game, see panel.js there.

const SLACK = 9;                       // how far beside a button a click still counts
export const ADVICE = 22031;           // a sound, the same in all games: what one can choose before a game

// look: { picture, x, y, high, buttons: [{ name, picture, x, y }] }, high being the height of a button. A button's
// picture shows it three times side by side: as usual, pressed, and grey.
export class Panel {
  constructor({ data }, { picture, x, y, high, buttons }) {
    Object.assign(this, { picture, x, y, high, pressed: null });
    this.buttons = buttons.map((button) => ({
      ...button, width: Math.floor(data.picture(button.picture).width / 3),
    }));
  }

  buttonAt(x, y) {
    const button = this.buttons.find((one) => x >= this.x + one.x - SLACK && x < this.x + one.x + one.width + SLACK
      && y >= this.y + one.y - SLACK && y < this.y + one.y + this.high + SLACK);
    return button ? button.name : null;
  }

  press(x, y) { this.pressed = this.held = this.buttonAt(x, y); }

  // The button stays pressed only while the finger is on it.
  move(x, y) { if (this.held) this.pressed = this.buttonAt(x, y) === this.held ? this.held : null; }

  // Returns the name of the button that has been clicked, or null.
  release() {
    const { pressed } = this;
    this.pressed = this.held = null;
    return pressed;
  }

  // Whether a click there does something.
  invites(x, y) { return this.buttonAt(x, y) !== null; }

  // To a game, films are panels, too (film.js, interview.js), but time passes in them. rest: in how many ms one has to
  // look at it again, as in game.js. isOver: whether it is to be closed. A panel only waits for a click.
  tick() {}

  get rest() { return Infinity; }

  get isOver() { return false; }

  // It is being closed: first, nothing is to be heard of it any more, and then comes what is left to do.
  hush() {}

  leave() {}

  parts() {
    const buttons = this.buttons.map(({ name, picture, x, y, width }) => ({
      picture, x: this.x + x, y: this.y + y, from: this.pressed === name ? width : 0, width,
    }));
    return [{ picture: this.picture, x: this.x, y: this.y }, ...buttons];
  }
}

// The choices before a game. choice: { level, expert, ... }; it is changed by clicks.
//
// look also has click, the sound of a button or a lamp when it is pressed, and of a marker when it is let go; lamp:
// { picture, width, height }, a picture that shows a lamp twice side by side, dark and lit; and fields: [{ name,
// area: [left, top, right, bottom], values, places, marker, label }]. values: what one can choose there. places: where
// the lamp of each value is, by its upper left corner. A finger needn't hit it: the nearest one counts. marker: a
// picture { picture, width, height } that slides from place to place, instead of lamps. label: where it says what is
// chosen, { picture, x, y, width }; the picture has all values side by side.
export class ChoicePanel extends Panel {
  constructor({ data, sound }, look, choice) {
    super({ data }, look);
    const { click, lamp, fields } = look, { width, height } = data.picture(look.picture);
    Object.assign(this, { sound, click, lamp, fields, choice, size: [width, height] });
    this.sliding = null;               // the field whose marker follows the finger
    this.advice = null;                // what is being said
  }

  // Says what one can choose here, until somebody clicks on the panel.
  advise() { this.advice = this.sound.play(ADVICE); }

  hush() {
    if (this.advice) this.advice.stop();
    this.advice = null;
  }

  press(x, y) {
    super.press(x, y);
    const field = this.held ? null : this.fieldAt(x, y);
    this.sliding = field && field.marker ? field : null;
    if (this.covers(x, y)) this.hush();
    if (this.held || (field && !this.sliding)) this.sound.play(this.click);
    if (field) this.pick(field, x, y);
  }

  move(x, y) { super.move(x, y); if (this.sliding) this.pick(this.sliding, x, y); }

  release() {
    if (this.sliding) this.sound.play(this.click);
    this.sliding = null;
    return super.release();
  }

  covers(x, y) { return x >= this.x && x < this.x + this.size[0] && y >= this.y && y < this.y + this.size[1]; }

  invites(x, y) { return super.invites(x, y) || this.fieldAt(x, y) !== null; }

  fieldAt(x, y) {
    const [across, down] = [x - this.x, y - this.y];
    return this.fields.find(({ area: [left, top, right, bottom] }) => across >= left && across < right
      && down >= top && down < bottom) || null;
  }

  pick({ name, values, places, marker }, x, y) {
    const { width, height } = marker || this.lamp;
    const away = places.map(([left, top]) => Math.hypot(this.x + left + width / 2 - x, this.y + top + height / 2 - y));
    this.choice[name] = values[away.indexOf(Math.min(...away))];
  }

  parts() {
    const { lamp, choice } = this;
    return [...super.parts(), ...this.fields.flatMap(({ name, values, places, marker, label }) => {
      const chosen = values.indexOf(choice[name]);
      const part = ({ picture, width }, [x, y], from) => ({ picture, x: this.x + x, y: this.y + y, from, width });
      return [
        ...(marker ? [part(marker, places[chosen], 0)]
          : places.map((place, i) => part(lamp, place, i === chosen ? lamp.width : 0))),
        ...(label ? [part(label, [label.x, label.y], chosen * label.width)] : []),
      ];
    })];
  }
}

// The levels from 1 to 10, and the places of a marker for them.
export const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
