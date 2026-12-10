// 관리자 비밀번호를 직접 바꾸고 싶을 때 쓰는 도구.
//   사용법:  node scripts/hash-password.mjs "새 비밀번호"
// 출력된 ADMIN_PASSWORD_HASH 한 줄을 (1) .env.local 과 (2) Vercel 환경변수에 넣고 다시 배포하면 바뀝니다.
// 비밀번호 원문은 어디에도 저장되지 않습니다. 12자 이상을 강하게 권장합니다.
// 아이디는 ADMIN_ID 환경변수로 따로 설정합니다.
import { randomBytes, scryptSync } from "node:crypto";

const pw = process.argv[2];
if (!pw) {
  console.error("사용법: node scripts/hash-password.mjs \"새 비밀번호\"");
  process.exit(1);
}
if (pw.length < 12) console.error("⚠ 비밀번호가 짧아요. 누구나 추측할 수 있어서 12자 이상을 강하게 권장합니다.");
const salt = randomBytes(16);
const hash = scryptSync(pw, salt, 64);
console.log(`ADMIN_PASSWORD_HASH=scrypt:${salt.toString("hex")}:${hash.toString("hex")}`);
