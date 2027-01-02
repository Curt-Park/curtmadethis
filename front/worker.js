// The front at Cloudflare. Pages come from here; what visitors do goes on to the builders, through a tunnel that only this front can use.
export default {
  async fetch(request, env) {
    const url = new URL(request.url), headers = new Headers(request.headers);
    if (env.TEST) { // a test address: only for those who came through the secret link once
      if (env.GATE && url.searchParams.get("gate") === env.GATE) return new Response(null, { status: 302, headers: { Location: "/anywhere/", "Set-Cookie": `gate=${env.GATE}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000` } });
      if (!env.GATE || !(request.headers.get("cookie") ?? "").split("; ").includes(`gate=${env.GATE}`)) return new Response("Not open yet.", { status: 404, headers: { "X-Robots-Tag": "noindex" } });
      if (!/^\/(api\/|anywhere\/made\/)/.test(url.pathname)) return env.ASSETS.fetch(request);
    }
    for (const name of ["x-front", "x-visitor"]) headers.delete(name);
    headers.set("x-front", env.FRONT_WORD); headers.set("x-visitor", request.headers.get("cf-connecting-ip") ?? "");
    try {
      const answer = await env.BUILDERS.fetch(`http://builders${url.pathname}${url.search}`, { method: request.method, headers, body: request.body, redirect: "manual" });
      if (answer.status < 502 || answer.headers.get("content-type")?.startsWith("application/json")) return answer;
    } catch (error) { console.error(error); }
    if (url.pathname.startsWith("/anywhere/made/")) return Response.redirect(`${url.origin}/anywhere/`, 302);
    return Response.json({ error: "The builders are asleep. Please come back a little later." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  },
};
