/**
 * Long work in small steps. A browser can only draw, play a sound or notice a tap between two pieces of work, and after a few seconds without a break it says that the page does not respond.
 * So whatever takes longer than a moment is written as a function with a `yield` after every step, and nobody has to wait for more than one of these steps.
 */
export type Steps = Generator<void, void>;
const line: (() => void)[] = [], { port1, port2 } = new MessageChannel(); let t0 = 0; port1.onmessage = () => { t0 = performance.now(); line.shift()!(); };
/** Lets the browser do whatever is waiting. */
export const breathe = () => new Promise<void>((ok) => { line.push(ok); port2.postMessage(0); });
/** Between two steps: goes on at once, or after a break when the last one was more than `ms` milliseconds ago. */
export const ease = async (ms = 10) => { if (performance.now() - t0 > ms) await breathe(); };
/** Goes through all steps, with breaks. */
export async function through(it: Steps, ms = 10) { while (!it.next().done) await ease(ms); }
/** All steps in one go. */
export const atOnce = (it: Steps) => { while (!it.next().done); };
