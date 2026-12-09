// 환경 변수 읽기: 붙여 넣을 때 딸려 온 앞뒤 공백·줄바꿈·따옴표를 걷어 냅니다.
export function env(name) {
  const v = process.env[name];
  if (!v) return '';
  return v.trim().replace(/^["']|["']$/g, '').trim();
}
