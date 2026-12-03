// Contact form endpoint: POST /api/contact
// Sends the enquiry to the studio inbox through Resend (https://resend.com).
// Configuration (Cloudflare dashboard → Workers → snape-website → Settings):
//   secret  RESEND_API_KEY   (required)
//   var     MAIL_TO          (default info@snape-conservation.com)
//   var     MAIL_FROM        (default "Snape Art Conservation <website@snape-conservation.com>";
//                             the domain must be verified in Resend)

const ALLOWED_ORIGINS = ["https://snape-conservation.com", "https://www.snape-conservation.com"];
const MAX_FILE = 10 * 1024 * 1024;
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf"];

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });

function toBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

const clean = (v, max) => String(v || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/contact") return new Response("Not found", { status: 404 });
    if (request.method !== "POST") return json({ ok: false, error: "method" }, 405);

    const origin = request.headers.get("origin");
    if (origin && !ALLOWED_ORIGINS.includes(origin) && !/^https?:\/\/localhost(:\d+)?$/.test(origin)) {
      return json({ ok: false, error: "origin" }, 403);
    }
    if (!env.RESEND_API_KEY) return json({ ok: false, error: "not_configured" }, 503);

    let form;
    try { form = await request.formData(); } catch (e) { return json({ ok: false, error: "bad_request" }, 400); }

    // Honeypot: bots fill this hidden field. Pretend success, send nothing.
    if (clean(form.get("_honey"), 200)) return json({ ok: true });

    const name = clean(form.get("name"), 120);
    const email = clean(form.get("email"), 200);
    const phone = clean(form.get("phone"), 60);
    const message = clean(form.get("message"), 5000);
    if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ ok: false, error: "invalid" }, 400);
    }

    const payload = {
      from: env.MAIL_FROM || "Snape Art Conservation <website@snape-conservation.com>",
      to: [env.MAIL_TO || "info@snape-conservation.com"],
      reply_to: email,
      subject: "New website enquiry — " + name.replace(/[\r\n]+/g, " "),
      text: `Name: ${name}\nEmail: ${email}\nPhone: ${phone || "-"}\n\nMessage:\n${message}\n`,
    };

    const file = form.get("attachment");
    if (file && typeof file === "object" && file.size > 0) {
      if (file.size > MAX_FILE) return json({ ok: false, error: "file_too_large" }, 413);
      if (!ALLOWED_TYPES.includes(file.type)) return json({ ok: false, error: "file_type" }, 415);
      payload.attachments = [{
        filename: clean(file.name, 120).replace(/[^\w.\- ]+/g, "_") || "attachment",
        content: toBase64(await file.arrayBuffer()),
      }];
    }

    let res;
    try {
      res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer " + env.RESEND_API_KEY },
        body: JSON.stringify(payload),
      });
    } catch (e) {
      return json({ ok: false, error: "upstream" }, 502);
    }
    if (!res.ok) {
      // Surface Resend's own explanation (e.g. "domain is not verified") to help setup;
      // it contains no secrets. Also written to the Worker logs.
      let detail = "";
      try { const e = await res.json(); detail = String(e.message || e.name || "").slice(0, 300); } catch (e) {}
      console.error("Resend error", res.status, detail);
      return json({ ok: false, error: "upstream", status: res.status, detail }, 502);
    }
    return json({ ok: true });
  },
};
