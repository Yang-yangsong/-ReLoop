import { connect } from "cloudflare:sockets";
import { letter } from "./letter.mjs";

// QQ SMTP over implicit TLS. Never record server replies, addresses or message bodies.
export async function deliver(env, to, code, purpose) {
  const { sender, password } = JSON.parse(env.MAIL_CONFIG);
  const socket = connect({ hostname: "smtp.qq.com", port: 465 }, { secureTransport: "on" });
  const reader = socket.readable.getReader(),
    writer = socket.writable.getWriter();
  const dec = new TextDecoder(),
    enc = new TextEncoder();
  let buffer = "",
    phase = "connect";
  const timer = setTimeout(() => socket.close().catch(() => {}), 11000);
  async function expect(status) {
    while (true) {
      const end = buffer.indexOf("\r\n");
      if (end < 0) {
        const r = await reader.read();
        if (r.done || buffer.length > 8192) throw Error("SMTP connection");
        buffer += dec.decode(r.value, { stream: true });
        continue;
      }
      const line = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      if (!status.includes(Number(line.slice(0, 3)))) throw Error("SMTP reply");
      if (line[3] !== "-") return;
    }
  }
  async function send(cmd, ...status) {
    await writer.write(enc.encode(cmd + "\r\n"));
    await expect(status);
  }
  try {
    await socket.opened;
    await expect([220]);
    phase = "greeting";
    await send("EHLO syy.loc.cc", 250);
    phase = "authorization";
    await send("AUTH LOGIN", 334);
    await send(btoa(sender), 334);
    await send(btoa(password), 235);
    phase = "envelope";
    await send("MAIL FROM:<" + sender + ">", 250);
    await send("RCPT TO:<" + to + ">", 250, 251);
    await send("DATA", 354);
    phase = "delivery";
    await send(letter(sender, to, code, purpose).raw + ".", 250);
    await writer.write(enc.encode("QUIT\r\n")).catch(() => {});
  } catch {
    console.error("Mail transport failed", phase);
    throw Object.assign(Error("邮件发送失败，请稍后再试"), { status: 503 });
  } finally {
    clearTimeout(timer);
    await socket.close().catch(() => {});
  }
}
