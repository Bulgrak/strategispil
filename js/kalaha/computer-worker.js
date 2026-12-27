// Runs the computer player beside the page: see think.js.

import { chooseHole } from './computer.js';

self.onmessage = ({ data }) => { self.postMessage(chooseHole(...data)); };
