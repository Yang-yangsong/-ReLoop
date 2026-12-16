import { verifyHuman } from "./turnstile.mjs";
import { check, permit, str, hash, derive, found } from "./core.mjs";

export async function session(c, userId) {
  const user = found(await c.one("SELECT id,username,nickname,role,enabled FROM users WHERE id=?", userId));
  permit(user.enabled);
  const rule = await c.one(
    "SELECT bannedUntil FROM account_rules WHERE uid=? AND bannedUntil>unixepoch()",
    userId,
  );
  check(!rule, 403, "该账号暂时停用，请稍后再试");
  const token = await hash(crypto.randomUUID() + crypto.randomUUID());
  await c.db.batch([
    c.stmt("INSERT INTO sessions VALUES(?,?,unixepoch()+7200)", await hash(token), userId),
    c.stmt("INSERT OR IGNORE INTO signins VALUES(date('now','+8 hours'),?)", userId),
  ]);
  return { token, user: { ...user, enabled: true } };
}

export async function email(c, env, deliver, verify = verifyHuman) {
  const { uid, admin, auth, route, req, db, stmt, one, run, b, throttle } = c;
  if (route === "GET email") {
    auth();
    const row = await one("SELECT email FROM mail_accounts WHERE uid=?", uid);
    return {
      bound: !!row,
      email: row?.email.replace(/^(.).*@/, "$1***@") || "",
      available: !!env.MAIL_CONFIG,
    };
  }
  check(!!env.MAIL_CONFIG && !!env.CODE_KEY, 503, "发信服务暂未启用");
  const address = str(b.email, 254).toLowerCase();
  check(
    /^[a-z0-9._%+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,63}$/.test(address) && !address.includes(".."),
    400,
    "请填写正确的邮箱",
  );
  const purpose = route === "POST register" ? "register" : b.purpose;
  const signup = purpose === "register" || purpose === "campus";
  const username = signup ? str(b.username, 32) : "";
  if (signup)
    check(
      /^[a-zA-Z0-9_]{3,32}$/.test(username) && username.toLowerCase() !== "admin",
      400,
      "用户名需为 3–32 位英文字母、数字或下划线，不能使用 admin",
    );
  check(["register", "campus", "bind", "login", "reset"].includes(purpose));
  if (purpose === "bind") auth();
  const scope = signup
    ? purpose + ":" + username.toLowerCase()
    : purpose === "bind"
      ? "bind:" + uid
      : purpose;
  const key = await hash(address);
  const ip = await hash(req.headers.get("CF-Connecting-IP") || "local");
  const proof = (code) => hash(env.CODE_KEY + "|" + key + "|" + scope + "|" + code);
  if (route === "POST email/send") {
    await throttle("mailip:" + ip, 10, 600);
    await verify(env, req, b.challenge, purpose);
    if (purpose === "register") {
      check(!(await one("SELECT 1 FROM users WHERE username=?", username)), 409, "该用户名已被注册");
    }
    if (purpose === "bind") {
      const self = await one("SELECT digest,salt FROM users WHERE id=?", uid);
      check(
        self.digest &&
          typeof b.password === "string" &&
          b.password.length <= 64 &&
          (await derive(b.password, self.salt)) === self.digest,
        403,
        "请确认当前账号密码",
      );
      check(!(await one("SELECT 1 FROM mail_accounts WHERE uid=?", uid)), 409, "此账号已绑定邮箱");
    }
    // 本机校园版使用独立的 MySQL 账号，在本机完成注册状态检查。
    if (purpose !== "campus") {
      const bound = await one("SELECT 1 FROM mail_accounts WHERE email=?", address);
      if (purpose === "login" || purpose === "reset") {
        check(bound, 400, "该邮箱未注册，请先注册或使用已绑定的邮箱");
      } else {
        check(!bound, 409, "该邮箱已绑定账号，请直接登录");
      }
    }
    await throttle("mailaddr:" + key, 6, 3600);
    await throttle("mailbudget", 150, 86400);
    const digits = new Uint32Array(1);
    do {
      crypto.getRandomValues(digits);
    } while (digits[0] >= 4294000000);
    const code = String(digits[0] % 1000000).padStart(6, "0"),
      digest = await proof(code);
    await run("DELETE FROM mail_codes WHERE expires<=unixepoch()");
    const ok = await run(
      `INSERT INTO mail_codes(address,purpose,proof,issued,expires) VALUES(?,?,?,unixepoch(),unixepoch()+300)
   ON CONFLICT(address) DO UPDATE SET purpose=excluded.purpose,proof=excluded.proof,issued=excluded.issued,expires=excluded.expires,attempts=0 WHERE issued<=unixepoch()-60`,
      key,
      scope,
      digest,
    );
    check(ok, 429, "请在 60 秒后重新发送");
    try {
      await deliver(env, address, code, purpose);
    } catch (e) {
      await run("DELETE FROM mail_codes WHERE address=? AND proof=?", key, digest);
      throw e;
    }
    return true;
  }
  found(route === "POST register" || (route === "POST email/verify" && purpose !== "register"));
  await throttle("verify:" + ip, 30, 600);
  check(typeof b.code === "string" && /^\d{6}$/.test(b.code), 400, "请输入六位验证码");
  if (purpose === "reset" || purpose === "register")
    check(
      typeof b.password === "string" &&
        /^[ -~]{8,64}$/.test(b.password) &&
        /[A-Za-z]/.test(b.password) &&
        /[0-9]/.test(b.password),
      400,
      "密码须为 8–64 位，至少包含一个英文字母和一个数字",
    );
  const digest = await proof(b.code);
  // Verify and consume atomically. A concurrent request cannot reuse the same code.
  const [used] = await db.batch([
    stmt(
      "DELETE FROM mail_codes WHERE address=? AND purpose=? AND proof=? AND attempts<5 AND expires>unixepoch()",
      key,
      scope,
      digest,
    ),
    stmt(
      "UPDATE mail_codes SET attempts=attempts+1 WHERE address=? AND purpose=? AND attempts<5 AND changes()=0",
      key,
      scope,
    ),
  ]);
  check(used.meta.changes === 1, 400, "验证码有误或已失效，请重新获取");
  if (purpose === "bind") {
    check(
      await run("INSERT OR IGNORE INTO mail_accounts(uid,email) VALUES(?,?)", uid, address),
      409,
      "该邮箱或账号已经绑定",
    );
    return true;
  }
  if (purpose === "campus") return true;
  const match = await one("SELECT uid FROM mail_accounts WHERE email=?", address);
  if (purpose === "reset") {
    check(match, 400, "此邮箱尚未绑定账号，请先使用原账号登录并绑定");
    const salt = crypto.randomUUID();
    await db.batch([
      stmt("UPDATE users SET salt=?,digest=? WHERE id=?", salt, await derive(b.password, salt), match.uid),
      stmt("DELETE FROM sessions WHERE uid=?", match.uid),
      stmt(
        "INSERT INTO notices(recipient,title,content) VALUES(?,'登录密码已更新','所有设备已退出，请使用新密码或邮箱验证码登录。')",
        match.uid,
      ),
    ]);
    return true;
  }
  if (purpose === "login") {
    check(match, 400, "该邮箱尚未注册，请先注册或绑定原账号");
    return session(c, match.uid);
  }
  check(purpose === "register" && !match, 409, "邮箱已绑定账号，请登录");
  const salt = crypto.randomUUID();
  try {
    const [, created] = await db.batch([
      stmt("INSERT INTO registration_intents(username,email) VALUES(?,?)", username, address),
      stmt(
        "INSERT INTO users(username,nickname,salt,digest) VALUES(?,?,?,?) RETURNING id",
        username,
        username,
        salt,
        await derive(b.password, salt),
      ),
    ]);
    return session(c, created.results[0].id);
  } catch (e) {
    if (String(e.message).includes("UNIQUE")) check(false, 409, "用户名或邮箱已注册，请登录");
    throw e;
  }
}
