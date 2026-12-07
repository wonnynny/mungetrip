# 뭉게트립 (Vercel 버전)

뭉이와 함께 여행 일정, 장소, 준비물을 한곳에서 챙기는 웹앱이에요. Next.js로 만들었고 Vercel에 올려서 써요.

- 탭 4개: 홈 · 일정 · 탐색 · 준비
- 도시 11곳, 내장 장소 264곳 (칭다오 29곳 새로 추가)
- 구글 로그인 (Auth.js), 구글 지도, 구글 장소 사진·평점·방문자 후기
- 일행 초대 · 공동 편집 · 가계부 정산 (Supabase)
- 효과음은 아주 짧은 '한 점' 소리 하나, 처음에는 꺼져 있어요

키를 하나도 넣지 않아도 바로 동작해요. 그때는 내장 장소 데이터와 그림 지도로 보여 주고, 저장은 그 기기에만 돼요. 키를 넣는 만큼 기능이 켜져요.

| 넣은 것 | 켜지는 기능 |
|---|---|
| 없음 | 일정 자동 생성, 그림 지도, 준비물, 현지 도구, 가계부, 기록 (이 기기에 저장) |
| `AUTH_*` | 구글 로그인 |
| `GOOGLE_MAPS_BROWSER_KEY` | 일정·지도 화면이 실제 구글 지도로 바뀜 |
| `GOOGLE_PLACES_SERVER_KEY` | 탐색에 실제 사진·평점·후기, 장소 자동 새로 고침, 호텔 검색 |
| `SUPABASE_*` + 로그인 | 다른 기기에서 이어서 쓰기, 다른 휴대폰과 함께 쓰기 |

---

## 1. Vercel에 올리기 (처음 한 번)

1. [vercel.com](https://vercel.com) 에서 **Continue with GitHub** 로 가입해요.
2. **Add New… › Project** 를 누르고 저장소 목록에서 `mungetrip` 옆의 **Import** 를 눌러요.
3. 설정은 그대로 두고 **Deploy** 를 눌러요. 1~2분 뒤 `mungetrip-xxxx.vercel.app` 같은 주소가 나와요.

이제 GitHub 저장소가 바뀔 때마다 Vercel이 알아서 다시 올려요. Claude에게 "이거 고쳐 줘"라고 하면 저장소를 고치고, 사이트는 1~2분 뒤 자동으로 바뀌어요.

환경 변수는 Vercel 프로젝트 › **Settings › Environment Variables** 에 넣어요. 넣은 뒤에는 **Deployments** 탭에서 맨 위 배포의 **⋯ › Redeploy** 를 한 번 눌러야 적용돼요.

## 2. 구글 로그인 켜기

1. [Google Cloud Console](https://console.cloud.google.com) 에서 프로젝트를 하나 만들어요 (이름: `mungetrip`).
2. **API 및 서비스 › OAuth 동의 화면**: 외부(External) 선택, 앱 이름 `뭉게트립`, 이메일 입력 후 저장. 게시 상태를 **프로덕션으로 게시** 로 바꿔야 다른 사람도 로그인할 수 있어요.
3. **사용자 인증 정보 › 사용자 인증 정보 만들기 › OAuth 클라이언트 ID**
   - 애플리케이션 유형: 웹 애플리케이션
   - 승인된 리디렉션 URI: `https://내사이트주소.vercel.app/api/auth/callback/google`
4. 나온 클라이언트 ID와 비밀번호를 Vercel 환경 변수에 넣어요.

| 이름 | 값 |
|---|---|
| `AUTH_GOOGLE_ID` | 클라이언트 ID |
| `AUTH_GOOGLE_SECRET` | 클라이언트 보안 비밀번호 |
| `AUTH_SECRET` | 아무 긴 무작위 문자열 (32자 이상) |

## 3. 구글 지도 · 장소 켜기

같은 Google Cloud 프로젝트에서:

1. **결제** 메뉴에서 결제 계정을 연결해요. (매달 무료 사용량이 있고, 넘으면 요금이 나와요)
2. **API 및 서비스 › 라이브러리** 에서 **Maps JavaScript API** 와 **Places API (New)** 를 각각 **사용 설정** 해요.
3. **사용자 인증 정보 › API 키** 를 두 개 만들어요.
   - 브라우저용: 애플리케이션 제한 **웹사이트** › `https://내사이트주소.vercel.app/*` 추가, API 제한 **Maps JavaScript API** 만 → `GOOGLE_MAPS_BROWSER_KEY`
   - 서버용: 애플리케이션 제한 없음, API 제한 **Places API (New)** 만 → `GOOGLE_PLACES_SERVER_KEY`
4. 요금이 걱정되면 **API 및 서비스 › Places API (New) › 할당량** 에서 하루 요청 수를 1,000 정도로 낮춰 두세요.

참고: 중국 도시(칭다오·다롄·상하이)는 구글 지도 정보가 적고, 중국 안에서는 VPN 없이 구글 지도가 열리지 않아요. 그래서 중국 도시는 내장 장소를 함께 보여 주고, 길찾기는 고덕지도로 열어요.

## 4. Supabase 켜기 (함께 쓰기 · 다른 기기에서 이어서)

1. [supabase.com](https://supabase.com) › New project (Region: Northeast Asia (Seoul))
2. **SQL Editor › New query** 에 `supabase/schema.sql` 내용을 전부 붙여넣고 **Run**
3. **Project Settings › Data API** 의 Project URL → `SUPABASE_URL`
4. **Project Settings › API Keys** 의 secret 키 (`sb_secret_...`) → `SUPABASE_SECRET_KEY`
   - 이 키는 서버에서만 쓰여요. 다른 곳에 붙여넣거나 공개하지 마세요.

함께 쓰기는 구글 로그인이 켜져 있어야 동작해요. Supabase가 없으면 '데모 모드'로, 같은 브라우저의 탭끼리만 함께 써져요.

## 폴더 구조

```
app/                 화면 틀과 서버 API (로그인, 장소 검색·사진·상세, 저장, 함께 쓰기)
auth.js              구글 로그인 설정
components/App.jsx   화면 이동
components/screens/  화면들 (시작·홈·일정·탐색·준비·함께 쓰기·가계부·기록·내 정보)
components/TripMap.jsx 구글 지도 / 그림 지도
lib/data/seed.js     내장 데이터 (나라 7 · 도시 11 · 장소 264 · 여행 팩 · 공항)
lib/plan.js          취향 점수, 일정 자동 생성, 동선 정리, 시간표
supabase/schema.sql  데이터베이스 표
```

입국 정보 확인일: 2026-12-07 (중국 무비자 30일, 2028년 12월 31일까지 연장 발표 반영)
