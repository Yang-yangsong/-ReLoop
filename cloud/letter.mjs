const titles = {
  register: "注册账号",
  campus: "本机实训注册",
  login: "邮箱登录",
  bind: "绑定邮箱",
  reset: "重置密码",
};
const base64 = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
const word = (text) => "=?UTF-8?B?" + base64(text) + "?=";
const part = (type, body) =>
  [
    "--taketwo35",
    "Content-Type: text/" + type + "; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    base64(body)
      .match(/.{1,76}/g)
      .join("\r\n"),
  ].join("\r\n");
export function letter(sender, to, code, kind) {
  const title = titles[kind];
  const caution =
    kind === "reset"
      ? "重置成功后，所有已登录设备都需要重新登录。"
      : "请勿将验证码转告他人，转场工作人员不会索取验证码。";
  const html = `<!doctype html><html lang="zh-CN"><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>转场 · ${title}</title></head>
<body style="margin:0;background:#eeece5;color:#1f201c;font-family:Arial,'Microsoft YaHei',sans-serif">
<div style="display:none;max-height:0;overflow:hidden">你的${title}验证码已送达，5 分钟内有效。</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:26px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background:#fffdf5;color:#1f201c;text-align:left">
<tr><td style="padding:22px 6%;border-top:6px solid #f65123">
<table role="presentation" width="100%"><tr><td style="font-size:20px;font-weight:900;letter-spacing:-.7px"><span style="color:#ee491e">▰</span> 转场 <i>TAKE TWO</i></td><td align="right" style="font:11px monospace;letter-spacing:1px">35 MM / 02</td></tr></table>
</td></tr>
<tr><td style="background:#f75426;color:#211e17;padding:26px 6% 20px">
<div style="font:bold 11px monospace;letter-spacing:2px">CAMPUS PASS　 /　${kind.toUpperCase()}</div>
<div style="font-size:36px;font-weight:900;letter-spacing:-2px;margin:14px 0">下一幕，<br>从这里开始。</div>
<div style="text-align:right;font:bold italic 18px Arial;letter-spacing:3px">◧　◧　◧　◧　◧　◧</div></td></tr>
<tr><td style="padding:28px 6% 26px"><strong style="font-size:16px">${title}验证码</strong>
<div style="font:bold 36px/1.6 'Courier New',monospace;letter-spacing:6px;margin-top:10px">${code}</div>
<div style="font-size:14px;color:#625e54;line-height:1.8">5 分钟内有效，仅可使用一次。</div>
</td></tr><tr><td style="padding:21px 6%;border-top:2px dashed #cdc8ba;font-size:13px;color:#625e54;line-height:1.8">${caution} 如果这次操作与你无关，请忽略本邮件。</td></tr>
<tr><td style="padding:16px 6%;background:#22231f;color:#fffdf5;font:12px monospace;letter-spacing:1px">TAKE TWO　/　校园闲置市集　　<span style="color:#ff7746">●</span></td></tr>
</table></td></tr></table></body></html>`;
  const plain =
    "转场 TAKE TWO · " +
    title +
    "验证码 " +
    code +
    "，5 分钟内有效，仅可使用一次。" +
    caution +
    "如果这次操作与你无关，请忽略本邮件。";
  const raw = [
    "From: " + word("转场 TAKE TWO") + " <" + sender + ">",
    "To: <" + to + ">",
    "Date: " + new Date().toUTCString(),
    "Message-ID: <" + crypto.randomUUID() + "@" + sender.split("@")[1] + ">",
    "Subject: " + word("转场 TAKE TWO · " + title + "验证码"),
    "MIME-Version: 1.0",
    'Content-Type: multipart/alternative; boundary="taketwo35"',
    "",
    part("plain", plain),
    part("html", html),
    "--taketwo35--",
    "",
  ].join("\r\n");
  return { raw, html };
}
