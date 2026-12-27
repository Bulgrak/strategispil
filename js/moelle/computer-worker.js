// Runs the computer player beside the page: see think.js.

import { chooseMove } from './computer.js';

self.onmessage = ({ data }) => { self.postMessage(chooseMove(...data)); };
