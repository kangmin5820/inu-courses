/**
 * CommonMark는 "**강조**한글", "수강률 ** 87.8%**"처럼 ** 주변 공백·글자 조합에서 강조를 인식하지 못한다.
 * 줄 단위로 ** 기호 개수가 짝수일 때만 강조 구간을 다시 조립해 화면 표시용으로 보정한다(다운로드 파일은 원문 유지).
 */
const isWord = (c?: string) => !!c && /[가-힣A-Za-z0-9]/.test(c);

export function fixBold(md: string): string {
  return md
    .split("\n")
    .map((line) => {
      const parts = line.split("**");
      if (parts.length < 3 || parts.length % 2 === 0) return line;
      let out = parts[0];
      for (let i = 1; i < parts.length; i += 2) {
        const inner = parts[i].trim();
        const before = out.slice(-1);
        const after = parts[i + 1]?.[0];
        // 글자 바로 옆에 붙은 ** 는 CommonMark가 인식한다. 기호(%, ) 등)로 시작/끝나는 강조만 공백이 필요하다.
        const spaceBefore = isWord(before) && !isWord(inner[0]);
        const spaceAfter = isWord(after) && !isWord(inner.slice(-1));
        out += `${spaceBefore ? " " : ""}**${inner}**${spaceAfter ? " " : ""}${parts[i + 1] ?? ""}`;
      }
      return out;
    })
    .join("\n");
}
