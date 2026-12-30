// Shows the game's picture in a canvas, as large as it fits, and finds out where in the picture a finger or the
// mouse is.

import { WIDTH, HEIGHT } from './stage.js';

const VERTICES = `
  attribute vec2 corner;
  varying vec2 at;                       // in pixels of the game's picture
  void main() {
    at = vec2(corner.x, 1.0 - corner.y) * vec2(${WIDTH}.0, ${HEIGHT}.0);
    gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
  }`;

// The pixels stay sharp at every size. A pixel of the screen that lies across the seam between two of them gets a
// mix. (The launcher does the same: Upscaler.cs, with the enhancement off.) The graphics chip mixes by itself when
// it is asked for a colour between two pixels, so it only has to be asked for the right place.
const COLORS = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif
  uniform sampler2D picture;
  uniform float scale;                   // pixels of the screen per pixel of the picture
  varying vec2 at;
  void main() {
    vec2 whole = floor(at), part = at - whole;
    vec2 place = min(part * scale, 0.5) + max((part - 1.0) * scale + 0.5, 0.0);
    gl_FragColor = vec4(texture2D(picture, (whole + place) / vec2(${WIDTH}.0, ${HEIGHT}.0)).rgb, 1.0);
  }`;

// What can lie over the page in the corners at the top, and how far it reaches in from the sides, in points, with some
// distance to it: a clock and the like, or the buttons of an app that shows the page under a bar of its own, as the
// Claude app does on a phone.
const CLOCK = { left: 98, right: 98 }, BUTTONS = { left: 98, right: 208 };
// A strip that isn't higher than this has no buttons. At the bottom, it is for the line that phones draw there. The
// picture can lie under that.
const STRIP = 34;

// Where the picture goes in a window of this size, in points, and how large it gets: { left, top, scale }. free: how
// much the device wants to be left free at each edge, for its camera or a bar for example. beside: how much of the
// screen there is on either side of the window. What lies in the corners counts from the edge of the screen.
export function placeFor(width, height, free, beside = 0) {
  const down = height - (free.bottom > STRIP ? free.bottom : 0);
  const below = [free.left, free.top, width - free.right, down];
  // On a phone held sideways, there is much room beside the picture, and little above it. So it can get larger between
  // the corners than below them.
  const corners = free.top > STRIP ? BUTTONS : CLOCK;
  const between = [
    Math.max(free.left, corners.left - beside), 0, width - Math.max(free.right, corners.right - beside), down,
  ];
  const scaleIn = ([left, top, right, bottom]) => Math.min((right - left) / WIDTH, (bottom - top) / HEIGHT);
  const room = scaleIn(between) > scaleIn(below) ? between : below, scale = Math.max(0, scaleIn(room));
  // In the middle of the window, or as near to it as the room allows.
  const middle = (whole, size, from, to) => Math.max(from, Math.min((whole - size) / 2, to - size));
  const [left, top, right, bottom] = room;
  return {
    left: middle(width, WIDTH * scale, left, right), top: middle(height, HEIGHT * scale, top, bottom), scale,
  };
}

// How far off a finger may be, in points. The mouse and a pen are exact.
export const slackOf = ({ pointerType }) => (pointerType === 'touch' ? 12 : 0);

export class Screen {
  // canvas: where to show the picture. Its parent fills the window, and its padding is what has to be left free.
  constructor(canvas) {
    this.canvas = canvas;
    this.pixels = null;
    this.gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
    if (this.gl) this.prepare(); else this.plain = canvas.getContext('2d', { alpha: false });
    // A phone can take the graphics chip away from a page in the background.
    canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.prepare(); this.redraw(); });
    // Without its padding, the space can stay as large as it was, although it is in another place.
    for (const box of ['border-box', 'content-box']) {
      new ResizeObserver(() => this.fit()).observe(canvas.parentElement, { box });
    }
    this.fit();
  }

  prepare() {
    const { gl } = this, program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, VERTICES], [gl.FRAGMENT_SHADER, COLORS]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'corner');
    gl.linkProgram(program);
    gl.useProgram(program);
    this.scale = gl.getUniformLocation(program, 'scale');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [what, value] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    ]) gl.texParameteri(gl.TEXTURE_2D, what, value);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, WIDTH, HEIGHT, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  }

  // Makes the canvas as large as it can be, 4 to 3, and puts it in its place, all in whole pixels of the screen.
  fit() {
    const { canvas } = this, space = canvas.parentElement, dense = window.devicePixelRatio || 1;
    const style = getComputedStyle(space), free = {};
    for (const edge of ['left', 'top', 'right', 'bottom']) free[edge] = parseFloat(style['padding-' + edge]) || 0;
    const { clientWidth: wide, clientHeight: high } = space, sides = [window.screen.width, window.screen.height];
    // An app can keep the page away from both ends of a phone that is held sideways.
    const beside = wide > high && high >= Math.min(...sides) ? (Math.max(...sides) - wide) / 2 : 0;
    const { left, top, scale } = placeFor(wide, high, free, beside);
    const width = Math.max(1, Math.floor(WIDTH * scale * dense));
    const height = Math.max(1, Math.floor(HEIGHT * scale * dense));
    canvas.style.left = Math.floor(left * dense) / dense + 'px';
    canvas.style.top = Math.floor(top * dense) / dense + 'px';
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = width / dense + 'px';
      canvas.style.height = height / dense + 'px';
    }
    this.redraw();
  }

  // What a Stage has drawn: its 640 by 480 pixels, and the rows in which something is new.
  show({ pixels, rows }) {
    this.pixels = new Uint8Array(pixels.buffer);
    this.redraw(rows);
  }

  // Without rows, all of it. The graphics chip keeps the others from the last time.
  redraw([first, end] = [0, HEIGHT]) {
    if (!this.pixels || this.lost) return;
    const { canvas, gl, plain } = this;
    if (gl) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(this.scale, canvas.width / WIDTH);
      const fresh = this.pixels.subarray(first * WIDTH * 4, end * WIDTH * 4);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, first, WIDTH, end - first, gl.RGBA, gl.UNSIGNED_BYTE, fresh);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else {
      this.small = this.small || Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT });
      const picture = new ImageData(new Uint8ClampedArray(this.pixels.buffer), WIDTH, HEIGHT);
      this.small.getContext('2d').putImageData(picture, 0, 0, 0, first, WIDTH, end - first);
      plain.drawImage(this.small, 0, 0, canvas.width, canvas.height);
    }
  }

  // The place in the game's picture under a finger or the mouse, and how far off that may be, all in its pixels.
  place(event) {
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - left) * WIDTH / width, y: (event.clientY - top) * HEIGHT / height,
      slack: slackOf(event) * WIDTH / width,
    };
  }
}
