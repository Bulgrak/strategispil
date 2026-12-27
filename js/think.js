// Lets a computer player think while the figures go on moving. It can take some seconds.

// choose(...question): finds the answer. worker: the address of a module that does the same beside the page, see
// computer-worker.js of each game. Returns a function that promises the answer to a question.
export function thinkWith(worker, choose) {
  return (...question) => new Promise((resolve) => {
    const thinkHere = () => resolve(choose(...question));                    // everything stands still meanwhile
    let helper;
    try {
      helper = new Worker(worker, { type: 'module' });
    } catch { thinkHere(); return; }
    helper.onmessage = ({ data }) => { helper.terminate(); resolve(data); };
    helper.onerror = () => { helper.terminate(); thinkHere(); };
    helper.postMessage(question);
  });
}
