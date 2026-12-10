/**
 * 관리자 인증 (서버 전용).
 *  - 비밀번호 원문은 저장하지 않는다. 환경변수 ADMIN_PASSWORD_HASH("scrypt:salt:hash")와 scrypt 로 비교한다.
 *  - 로그인에 성공하면 HMAC 서명된 세션 토큰을 httpOnly 쿠키로 발급한다(JS에서 읽을 수 없음).
 *  - 쓰기 API는 모두 requireAdmin() 을 통과해야 한다.
 */
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const COOKIE = "inu_admin";
export const SESSION_HOURS = 8;

const safeEq = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

export function verifyPassword(password: string): boolean {
  const stored = process.env.ADMIN_PASSWORD_HASH ?? "";
  const [scheme, saltHex, hashHex] = stored.split(":");
  if (scheme !== "scrypt" || !saltHex || !hashHex || password.length === 0 || password.length > 200) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return safeEq(actual, expected);
}

const sha = (v: string) => createHash("sha256").update(v).digest();

/** 아이디(ADMIN_ID)와 비밀번호(해시)를 함께 확인한다. 어느 쪽이 틀렸는지 응답 시간으로 드러나지 않게 항상 둘 다 계산한다. */
export function verifyAdmin(id: string, password: string): boolean {
  const adminId = process.env.ADMIN_ID ?? "";
  const idOk = adminId.length > 0 && id.length <= 100 && safeEq(sha(id), sha(adminId));
  const pwOk = verifyPassword(password);
  return idOk && pwOk;
}

const sign = (payload: string) => createHmac("sha256", process.env.ADMIN_SESSION_SECRET ?? "").update(payload).digest("hex");

export function createSessionToken(): string {
  const exp = Date.now() + SESSION_HOURS * 3600_000;
  const payload = `${exp}.${randomBytes(12).toString("hex")}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined | null): boolean {
  if (!token || !process.env.ADMIN_SESSION_SECRET) return false;
  const i = token.lastIndexOf(".");
  if (i < 0) return false;
  const payload = token.slice(0, i), sig = token.slice(i + 1);
  if (!safeEq(Buffer.from(sig), Buffer.from(sign(payload)))) return false;
  const exp = Number(payload.split(".")[0]);
  return Number.isFinite(exp) && exp > Date.now();
}

export const cookieOptions = (maxAgeSec = SESSION_HOURS * 3600) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const, // 다른 사이트에서 날아오는 요청에는 쿠키가 붙지 않는다(CSRF 방어)
  path: "/",
  maxAge: maxAgeSec,
});

/** 다른 사이트(Origin)에서 온 요청이면 거부한다. Origin 헤더가 없는 같은 출처 요청은 통과. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.get("host"); } catch { return false; }
}

/** 본문이 있는 쓰기 요청 방어: 같은 출처이면서 JSON 이어야 한다. */
export function sameOriginJson(req: Request): boolean {
  return sameOrigin(req) && (req.headers.get("content-type") ?? "").includes("application/json");
}

export function readCookie(req: Request, name: string): string | null {
  const raw = req.headers.get("cookie") ?? "";
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

export const isAdmin = (req: Request) => verifySessionToken(readCookie(req, COOKIE));
