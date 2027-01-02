// X: signing in, and answering the posts of people who called the bot. Without keys only the test sign-in of this computer works.
import { createHash, randomBytes } from "node:crypto";

export function connectX({ env, store, site, api = "https://api.x.com", web = "https://x.com" }) {
  const { X_CLIENT_ID: client, X_CLIENT_SECRET: secret, X_BOT_ID: bot, X_BOT_REFRESH_TOKEN: firstToken } = env, back = `${site}/api/signed-in`, open = new Map();
  const ask = async (path, options = {}, token) => { const response = await fetch(api + path, { signal: AbortSignal.timeout(20000), ...options, headers: { ...(token && { Authorization: `Bearer ${token}` }), ...options.headers } }), answer = await response.json().catch(() => ({})); if (!response.ok) throw Object.assign(new Error(`X answered ${response.status}: ${answer.detail ?? answer.error_description ?? answer.title ?? ""}`), { status: response.status }); return answer; };
  const tokens = (fields) => ask("/2/oauth2/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Basic ${Buffer.from(`${client}:${secret}`).toString("base64")}` }, body: new URLSearchParams(fields).toString() });
  let botToken = null; const botId = () => bot ?? store.note("x_bot"), BOT_NAME = "curtmadethisbot";
  /** The bot's own key lasts two hours; each time a new one for the next time comes with it. */
  async function asBot() { if (botToken?.until > Date.now()) return botToken.key; const answer = await tokens({ grant_type: "refresh_token", refresh_token: store.note("x_refresh") ?? firstToken, client_id: client }); if (answer.refresh_token) store.write("x_refresh", answer.refresh_token); botToken = { key: answer.access_token, until: Date.now() + (answer.expires_in - 120) * 1000 }; return botToken.key; }

  return {
    canSignIn: !!(client && secret), get canAnswer() { return !!(client && secret && botId() && (firstToken || store.note("x_refresh"))); },
    /** Where to send the visitor. Only reading the public profile is asked for, never writing. `asBot`: once, by hand, for the bot account itself. */
    door(next, asBot = false) { for (const [key, { at }] of open) if (Date.now() - at > 6e5) open.delete(key); const state = randomBytes(18).toString("base64url"), verifier = randomBytes(40).toString("base64url"); open.set(state, { verifier, next, asBot, at: Date.now() }); return { state, url: `${web}/i/oauth2/authorize?${new URLSearchParams({ response_type: "code", client_id: client, redirect_uri: back, scope: asBot ? "users.read tweet.read tweet.write offline.access" : "users.read tweet.read", state, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256" })}` }; },
    async welcome(code, state) { const kept = open.get(state); open.delete(state); if (!kept || Date.now() - kept.at > 6e5) throw new Error("This sign-in is too old. Please try again."); const { access_token, refresh_token } = await tokens({ grant_type: "authorization_code", code, redirect_uri: back, code_verifier: kept.verifier, client_id: client }), { data } = await ask("/2/users/me?user.fields=profile_image_url", {}, access_token);
      if (kept.asBot) { if (data.username.toLowerCase() !== BOT_NAME) throw new Error(`This was @${data.username}, not the bot. Nothing was kept.`); store.write("x_bot", data.id); store.write("x_refresh", refresh_token); botToken = null; return { next: kept.next, person: null }; }
      return { next: kept.next, person: { id: `x${data.id}`, handle: data.username, name: data.name, picture: data.profile_image_url } }; },

    /** Finds new posts that call the bot and lead to something made here, then answers those whose thing is finished. Costs nothing while nobody waits. */
    async round() {
      if (!this.canAnswer || !store.waiting()) return 0; const token = await asBot(), since = store.note("x_since"), { data = [], meta } = await ask(`/2/users/${botId()}/mentions?max_results=50&tweet.fields=author_id,entities${since ? `&since_id=${since}` : ""}`, {}, token);
      for (const post of data) { const id = (post.entities?.urls ?? []).map(({ expanded_url: url = "" }) => url.match(/\/made\/([a-z0-9]{6,16})/)?.[1]).find(Boolean); if (id) store.posted(id, `x${post.author_id}`, post.id); }
      if (meta?.newest_id) store.write("x_since", meta.newest_id);
      let count = 0; for (const one of store.toTell()) {
        store.told(one.id); // first: better no answer than two
        try { await ask("/2/tweets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: `It stands! ${one.place ? `${one.place}: ` : ""}${site}/anywhere/made/${one.id}`, reply: { in_reply_to_tweet_id: one.post } }) }, token); count++; } catch (error) { console.error(`No answer to ${one.post}: ${error.message}`); }
      }
      return count;
    },
  };
}
