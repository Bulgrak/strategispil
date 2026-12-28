// Lets a computer player think while the figures go on moving. It can take some seconds.

export class Thinker {
  // choose(...question): finds the answer. worker: the address of a module that does the same beside the page, see
  // computer-worker.js of each game.
  constructor(worker, choose) { Object.assign(this, { worker, choose, helper: null }); }

  // Promises the answer. It only thinks about one question at a time.
  ask(...question) {
    this.stop();
    return new Promise((resolve, reject) => {
      const thinkHere = () => {                                              // everything stands still meanwhile
        try { resolve(this.choose(...question)); } catch (error) { reject(error); }
      };
      let helper;
      try { helper = new Worker(this.worker, { type: 'module' }); } catch { thinkHere(); return; }
      this.helper = helper;
      const end = (what) => { if (this.helper === helper) { this.stop(); what(); } };
      helper.onmessage = ({ data }) => end(() => resolve(data));
      helper.onerror = () => end(thinkHere);
      helper.postMessage(question);
    });
  }

  // Nobody waits for the answer any longer. If the helper hasn't found one, it is done here.
  hurry() { if (this.helper) this.helper.onerror(); }

  // Nobody wants to know the answer any more.
  stop() {
    if (this.helper) this.helper.terminate();
    this.helper = null;
  }
}
