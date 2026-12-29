// How far a sync is, for "about 1 min left" on the purchase phone page and in the purchase Sheet. Step names only.
//   post = tells the All in one Sheet; it answers about how many seconds are left until the purchases are in
//   tell = tells the purchase Sheet, whose top row shows it (nothing for a sync that reads no purchases)
// It never holds the sync up: the messages go out one after the other in the background, each for 8 seconds at most.
const cap = p => { let w; return Promise.race([p, new Promise((_, no) => { w = setTimeout(() => no(new Error('slow')), 8000); })]).finally(() => clearTimeout(w)); };
const TOP = ['stock', 'login', 'open', 'again'];

export function makeSteps({ kind, run, again, post, tell }) {
  let chain = Promise.resolve(), last = '', info = {};
  const id = `${run}-${again ? 1 : 0}`;
  return {
    id, last: () => last, info: () => info,   // info = its newest answer: when 3137 is read next, the compulsory times
    step(s) {
      last = s;
      chain = chain.then(async () => {
        let left = null;
        if (post) try { info = await cap(post({ action: 'syncstep', kind, run, s })); left = info.left; } catch {}
        if (tell && (TOP.includes(s) || s === 'fail')) try { await cap(tell({ action: 'step', run: id, s: s === 'fail' ? 'end' : s, left })); } catch {}
      });
    },
    flush: () => cap(chain).catch(() => {}),
  };
}
