import { AsyncLocalStorage } from "node:async_hooks";

/** Inside `stopping.run(signal, …)` every question to an AI ends at once when its visitor stops the build: nobody pays for what nobody wants. */
export const stopping = new AsyncLocalStorage(), halt = () => stopping.getStore()?.throwIfAborted();
export const within = (time) => { const stop = stopping.getStore(), late = AbortSignal.timeout(time); return stop ? AbortSignal.any([late, stop]) : late; };

// Whether the AI can still be paid. The only limits on building are the one set for the key at OpenRouter, and what is left in the account.
const SAYS = "The AI budget is used up, so nothing new can be built right now. Everything that stands can still be visited. Please come back later.";
export class Empty extends Error { constructor() { super(SAYS); this.status = 503; } }

let closed = 0, opens = null, known = { at: 0, left: Infinity };
/** Too many questions at once for what is left in the account: this passes as soon as some of them are answered. */
export const isCrowded = (error) => /in_flight_budget/.test(typeof error === "string" ? error : `${error?.metadata?.limit_source} ${error?.metadata?.reason} ${error?.message}`);
/** Asks again when it was only crowded: `waits` are the seconds in between. */
export async function patiently(run, waits = [20, 40, 60, 90, 120]) {
  for (const seconds of waits) { try { return await run(); } catch (error) { if (!error.isCrowded) throw error; console.error(`crowded, again in ${seconds} s`); await new Promise((resolve) => setTimeout(resolve, seconds * 1000)); halt(); } }
  return run();
}
/** What OpenRouter answers when the money is gone. `error`: { code, message, metadata }, or only its text. A full line of running requests is something else and passes by itself. */
export function isEmpty(error) {
  if (!error) return false; const text = typeof error === "string" ? error : `${error.code ?? error.status ?? ""} ${error.message ?? ""}`, source = error.metadata?.limit_source;
  if (isCrowded(error)) return false; return source === "openrouter_key_limit" || source === "openrouter_credits" || !!error.metadata?.limit_usd || /^402\b|\b402\b.*(credit|payment)|insufficient credits|key limit exceeded|(monthly|weekly|daily|total) limit/i.test(text);
}
/** Throws the right error for an answer of OpenRouter that went wrong. */
export function fail(error, otherwise = "") { if (isEmpty(error)) { shut(error); throw new Empty(); } throw Object.assign(new Error(`${otherwise}${error?.message ?? error}`), { isCrowded: isCrowded(error) }); }
export function shut(error) { closed = Date.now(); opens = error?.metadata?.resets_at ?? opens; known.at = 0; console.error(`the AI budget is used up: ${error?.message ?? error}`); }

/** Is there enough for `builds` more? Asks OpenRouter at most once a minute. */
export async function isOpen(builds = 1) {
  if (Date.now() - known.at > 60000) {
    known.at = Date.now();
    const look = async (url) => (await (await fetch(url, { headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` }, signal: AbortSignal.timeout(6000) })).json()).data;
    try { const url = process.env.KEY_URL ?? "https://openrouter.ai/api/v1/key", [key, account] = await Promise.all([look(url), look(url.replace(/key$/, "credits")).catch(() => null)]); known.left = Math.min(key?.limit_remaining ?? Infinity, Number.isFinite(account?.total_credits) ? account.total_credits - account.total_usage : Infinity); opens = known.left === key?.limit_remaining ? key?.effective_budget?.resets_at ?? null : null; } catch { /* then the next build finds out */ }
  }
  if (known.left < builds * 1.5) return false;
  return Date.now() - closed > 15 * 60000; // the key may have room while the account is empty: after a while one may try again
}
export const until = () => opens;
