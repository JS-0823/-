# 사진 보정 앱 개발 인수인계 (V21, 2026-12-15)

## 작업 시작 지침

- [운영 사이트](https://js-0823.github.io/-/)는 GitHub Pages에서 `JS-0823/-`의 `main` 루트로 배포한다. 작업 전 최신 `main`과 Pages 배포를 확인하고 같은 브랜치를 동시에 수정하는 작업이 없는지 확인한다.
- V20.1 복구 기준은 [backup/v20-1-before-recognition](https://github.com/JS-0823/-/tree/backup/v20-1-before-recognition)의 `1ea7bdc6efc8be335ec82ef2ef64c00a0f5b6457`이다. V19 복구 기준은 [backup/v19-before-fast-start](https://github.com/JS-0823/-/tree/backup/v19-before-fast-start)의 `4d6dddf2af57029ac64a4b7b5f0c964dfe65e6f1`이다. V18 복구 기준은 [backup/v18-before-local-quality](https://github.com/JS-0823/-/tree/backup/v18-before-local-quality)의 `8205ca24ea0610821fb3373626bb41ea69effab1`이다. 이전 복구 브랜치로 `backup/v17-before-quality`, `backup/pre-ai-style`도 남아 있다.
- 복구할 때 배포 병합을 되돌리는 별도 커밋으로 `main`을 갱신하고 Pages의 운영 응답을 확인한다. 캐시 확인은 `sw.js`의 버전 이름으로 한다. 즐겨찾기·레시피·생성 기록을 보존하려면 앱 삭제와 브라우저 데이터 초기화를 피한다.
- 이 문서는 주요 결정과 코드 상태를 정리한다.

## V21 흐린 사진 인식

- 어려운 사진 표본을 따로 만들었다. `test/scene-hard-fixtures.json`은 Wikimedia Commons 사진 38장(먼 인물 14, 사람 없는 풍경 10, 야경·흐린 밤 7, 특이한 구도 7)의 출처·저자·라이선스·판정 기준이다. `python3 test/make-stress-variants.py <fixtures.json> <사진 폴더>`가 원본마다 초점 흐림(`~blur`), 14도 기울기(`~tilt`), 야경에는 손떨림(`~shake`)과 어둡고 노이즈 낀 사본(`~dim`)을 만든다. `node test/scene-hard-benchmark.mjs <fixtures.json> <사진 폴더>`가 변형별·묶음별 점수를 낸다. 이미지는 저장소에 넣지 않았다. 기존 74장 중 3장은 Wikimedia 요청 제한으로 받지 못해 71장으로 쟀고, `scene-benchmark.mjs`는 없는 사진을 건너뛰고 `skipped`로 알려 준다.
- 기준선에서 가장 큰 약점은 흐림이었다. 기존 71장의 흐린 사본은 주 장면 57/71, 어려운 38장의 흐린 사본은 16/37이었다. 거의 모두 장면이 비어(`null`) 기본 추천으로 떨어졌고, 원인은 흐림이 CLIP을 `기타`의 "plain wall or abstract texture" 설명 쪽으로 끌어당기는 것이었다. 맞는 장면은 대부분 2위였다(차이 0.001~0.023).
- 그래서 224px 분석 프레임의 선명도(라플라시안 절댓값 평균, 여백 제외)를 재서 흐린 사진일수록 `기타` 점수만 최대 0.025 깎는다. 선명도 12 이상은 그대로, 5 이하에서 전부 적용한다(`SOFT_FOCUS`). 원본 사진의 선명도 중앙값은 34, 흐린 사본은 6이었다. 값은 저장한 점수로 다시 판정해 고른 넓은 안정 구간의 가운데다. 추가 모델 추론은 없다.
- 결과: 흐린 사본 주 장면 기존 71장 57→65, 어려운 38장 16→31. 원본 결과는 그대로다(주 장면 70/71, 복합 25/27, 인물 26/26, 오탐 0/43). 기울기·손떨림·어두운 사본도 변화 없음. 흐린 사진 속 인물 검출(기존 17/26, 어려운 8/14)과 흐린 야경 원본 2장(빛 번짐 사진은 장면 없음, 정원 야경은 식물)은 아직 남은 과제다. 실제 Chrome 390px에서 흐린 해변 사본이 `바다`와 바다 추천으로 바뀌는 것을 확인했다.
- 앱 캐시는 `correction-recipe-v21-soft-focus`다. 저장소 키와 GPT 변환·Cloudflare 파일은 바꾸지 않았다.

## V20 첫 사진이 바로 보이기

- 사진을 열면 규칙 기반 진단과 추천 4개(자연스럽게 + 3)를 모델이 끝나기 전에 그린다. 이 환경에서 파일 선택 후 첫 추천까지 346ms, 모델이 이미 준비된 다음 사진은 114ms였다. 모델 결과가 오면 태그와 추천 카드를 짧게 바꾸되, 사용자가 이미 고른 룩은 바꾸지 않는다. 그 경우에는 `더 정확한 추천 준비됨`만 보여 주고, 눌렀을 때 태그와 다른 추천을 갱신한다. 고른 카드와 적용 중인 보정 값은 그대로 둔다. 확인한 예: 자연스럽게를 먼저 누르면 태그는 `평범한 장면`으로 남고, 버튼을 누른 뒤에야 `음식`과 음식 추천으로 바뀌며 레시피 숫자는 유지됐다.
- 모델 다운로드와 준비 상태는 진단 아래에 작은 금색 막대로 표시한다. 가중치 두 파일의 크기가 잡히면 `18% · 17MB/94MB`처럼 퍼센트와 용량을 함께 보여주고, 처음 받는 동안에만 `처음 한 번만 내려받아요`를 붙인다. 설정 파일만 끝난 상태를 100%로 세지 않는다. 390px 너비에서 막대는 358px였다.
- 첫 화면이 한가해지면 워커가 Transformers.js와 두 모델을 미리 받는다. `navigator.connection.saveData`, `effectiveType`이 `slow-2g`/`2g`/`3g`, `type`이 `cellular`이면 미리받기를 미루고, 사진을 고르면 그때 받는다. 연결 정보가 없는 iPhone Safari는 미리받기를 한다. `navigator.storage.persist()`는 시작 때와 사진을 고를 때 호출한다. 이 헤드리스 Chrome에서는 거절됐다.
- 모델 파일은 Transformers.js의 `transformers-cache`에, 런타임과 WASM은 서비스 워커 `photo-runtime-v20`에 둔다. 앱 캐시 이름은 `correction-recipe-v20-fast-start`였고, 아래 수정과 함께 `correction-recipe-v20-1-fast-start`로 올렸다. 갱신 때 `transformers-cache`는 지우지 않는다. 같은 프로필의 두 번째 실행은 캐시 적중으로 준비까지 943ms였고, ONNX·WASM·런타임 주소로 새 네트워크 요청이 없었다. 첫 실행은 캐시 미스였고 준비까지 1992ms였다. 이 가상머신의 회선이 빨라서이며, V19에서 기록한 약 41초는 다른 네트워크의 첫 사진 기준이다. 느린 회선에서도 추천 4개는 다운로드가 끝나기 전에 남는다.
- 더 작은 모델은 정확도가 유지될 때만 바꾸기로 하고, 바꾸지 않았다. 같은 Wikimedia 파생본 74장과 단일 스레드 CPU에서 V19 모델은 주 장면 72/74, 복합 태그 26/28, 인물 28/28, 오탐 0/44로 두 번 같았다. 공개된 V19 수치(73/74, 27/28)보다 주 장면·복합 태그가 각 1장 적고, 인물 검출은 같다. 3스레드는 주 장면이 67에서 71 사이로 흔들려 채택 기준으로 쓰지 않았다. CLIP q4는 71/74, 복합 22/28, 인물 26/28이고 중앙 추론이 243ms로 q8의 148ms보다 느렸다. CLIP이 인물을 가리킬 때만 YOLOS를 돌리는 조건은 인물 25/28, 복합 24/28이라 제외했다. MobileCLIP-S0 비전 파일은 11.8MB지만 Transformers.js 3.5.2에서 텍스트 타워가 ONNX 브로드캐스트 오류(17 대 77)로 실패해 프로토타입을 만들지 못했다. GitHub Pages는 COOP/COEP가 없어 `crossOriginIsolated`가 거짓이고 WASM은 한 스레드다. 격리된 환경에서만 스레드를 늘리도록 해 두었다. 이 Chrome에는 `navigator.gpu`가 있었으나 WebGPU로 74장을 다시 재지 않아 장치 기본값은 WASM으로 뒀다.
- 저장소 키 `studio-taste-v1`, `iphone-photo-looks-v1`, `photo-ai-history/images`는 그대로다. V19 서비스 워커가 설치된 뒤 V20으로 갱신하면 앱이 자동으로 새로고침되고 `새 버전으로 업데이트됐어요`가 뜬다. 그 과정에서 즐겨찾기, 레시피, IndexedDB 기록은 남았고 캐시 이름은 `correction-recipe-v20-fast-start`가 됐다. GPT 변환 탭, `ai/app.js`, `cloudflare/`는 변경하지 않았다.
- 병합 전 검토(2026-12-14)에서 미리받기가 실패하면(오프라인 실행, CDN 차단) 빈 화면의 `모델 받는 중` 막대가 계속 남는 문제를 찾아 고쳤다. 워커의 `warmup-error`가 저장된 진행 상태를 지우고, 사진 분석 중이 아니면 막대를 숨긴다. 사진 분석은 그대로 기본 추천 4개로 끝난다. 테스트는 `test/studio-diagnose.js`의 `warmup failure hides progress`다.
- 기존 테스트 `node test/chips.js`, `node test/studio-diagnose.js`, `node test/scene-selection.mjs`, `node test/studio-render.js`를 통과했다. 재현용 벤치마크는 `PHOTO_THREADS=1 node test/scene-benchmark.mjs <사진 폴더>`다. `PHOTO_CLIP_DTYPE=q4`로 q4를 다시 잴 수 있다.

## 기존 앱과 사용자 요구
- 다른 AI가 만든 검정/골드 PWA. 보정, 레시피, AI 변환 탭. 기존 주소/디자인/수동 보정/즐겨찾기 유지. 가족용 운영 우선.
- index.html, boot.js, app.js, styles.css, studio/app.js, studio/engine.js, studio/presets.js, studio/diagnose.js, ai/app.js, sw.js. ai-preview.html은 과거 격리 시험 페이지이며 정식 앱이 아니다.
## GPT 변환
- 여섯 스타일: 지브리풍 감성/클래식, 3D 애니메이션, 수채화, 연필 스케치, 유화. 원본 인물/성별/구도 유지 목표. 기존 FLUX 4B/9B 품질 불만으로 GPT 전용 UI 선택. 서버의 이전 모델 경로는 남아 있음.
- Worker cloudflare/worker.js, schema cloudflare/schema.sql. 기존 photo-style-ai Worker에 AI, QUOTA(D1), APP_PASSWORD, OPENAI_API_KEY 바인딩. 비밀값은 절대 저장소/문서에 넣지 않는다. 공개 저장소이므로 민감한 계정/결제 정보도 기록하지 않는다.
- OpenAI images/edits, 현재 코드 모델 gpt-image-2.5-sunburst, high, JPEG, 1024 정사각 또는 1536x1024/1024x1536. 모델 변경 전 실제 지원 및 비용 확인. 원본 비율에 맞춰 contain 출력(여백 가능).
- 가족 인증 30일 서명 토큰, IP별 15분 10회 로그인 제한. CORS는 인증 대체 불가. D1 gpt:trial:v1 누적 50회 원자적 제한, 실패도 차감. 달러 지출 한도 아님. 사용자가 서버 배포 및 GPT 변환 작동을 확인한 이력 있음. 실제 최신 서버 설정은 직접 재확인 필요.
- 사용자 요구: 확인창에 유료/API 잔액 차감 문구 제외, 횟수 차감 및 제한 안내. 개인정보 안내에는 외부 처리 및 일시 보관 가능성 명시. 일반 보정/인식은 로컬.
- 생성 기록 IndexedDB photo-ai-history/images, 성공 결과 자동 보관, 개별/전체 삭제, 이전 결과 보기/저장. YYMMDD · 스타일 표시; 이전 기록 스타일 미기록 가능. 기기/브라우저별이며 데이터 삭제 시 손실. 저장 버튼 왼쪽 저장(갤럭시용) 직접 다운로드, 오른쪽 저장(아이폰용) 시스템 공유. 네이티브 갤러리 직접 저장 보장 불가. 사용자 정상 작동 확인.
- 가족용 API 비용 관리 설정은 별도 콘솔에서 확인. 공개 서비스에 개인 API 무제한 제공 금지. ChatGPT 구독 사용량을 외부 앱에서 직접 사용하는 공식 방식은 확인되지 않음. 공개 출시 별도 검토(개인 API 또는 ChatGPT 이동, 개인정보/상표/스토어 정책). 가족용 운영 변경 금지.
## V19 기기 내 인식과 보정

- `studio/scene-worker.mjs`는 Dedicated Worker에서 사진 분석을 실행한다. 최신 사진만 대기열에 두고 오래된 분석 결과는 적용하지 않는다. 모델이 없거나 로딩에 실패하면 밝기·채도 등 기본 분석으로 추천 4개를 표시한다. 응답 제한은 120초이며 다음 사진에서 다시 시도할 수 있다. 인물 검출만 실패한 경우 전체 장면 분석은 쓸 수 있다.
- 장면에는 기존 CLIP 비전 모델(q8)을 사용한다. 11개 장면과 기타를 각각 여러 문장으로 설명한 벡터를 평균 내어 저장소에 포함했다. 전체 구도는 여백을 채워 분석하고 가로세로 비율 차이가 큰 사진은 중앙도 함께 본다. 음식·인물·실내, 바다·노을, 야경·건축물, 여행·건축물 등은 관계와 점수 차를 확인해 최대 3개 태그를 보여준다. CLIP 점수는 보정된 확률이 아니며 여행은 관광 명소와 현장 구도가 보일 때 붙는 분류다.
- 인물 검출에는 YOLOS Tiny(q8)를 사용한다. 인물 후보의 크기와 검출 점수를 보고 모호한 후보는 확대 영역을 CLIP으로 한 번 더 비교한다. 먼 인물은 장면 태그에 포함할 수 있으며, 인물용 후보와 피부색 보호는 인물이 사진의 주요 부분을 차지할 때 적용한다. 얼굴 인식이나 인물 신원 확인은 하지 않는다. [CLIP 모델](https://huggingface.co/Xenova/clip-vit-base-patch32) · [YOLOS Tiny 모델](https://huggingface.co/Xenova/yolos-tiny)
- 런타임은 Transformers.js 3.5.2 및 WASM 단일 스레드다. 분석 입력은 긴 변 640px 이하이며 사진은 메모리에서 Worker로 전달한다. 네트워크에는 라이브러리와 고정 리비전 모델 다운로드만 요청한다. 가중치는 CLIP 비전 89.1MB, YOLOS Tiny 9.7MB로 합계 약 99MB다. V18 전체 CLIP 153.7MB보다 약 36% 적다. 모델 캐시와 WASM 파일의 보존 여부는 브라우저에 따라 달라진다.
- 자연스럽게 1개와 추천 3개를 제공한다. 밝기 분포, 밝은 영역과 그림자, 역광, 중성색이 충분한 영역의 색 치우침, 채도, 어두운 부분의 텍스처를 반영한다. 태그가 불확실하면 기본 후보를 쓰고 장면별 후보에는 선호도 점수를 제한적으로 반영한다.
- `studio/engine.js`의 V19 렌더 옵션은 하이라이트 채널을 공통 비율로 압축해 색이 틀어지는 현상을 줄이고 사람 사진에는 피부색에 해당하는 픽셀의 색 이동을 완화한다. 세부 조정의 노이즈 감소는 어두운 픽셀을 중심으로 주변의 비슷한 색만 섞어 강한 윤곽을 보호한다. 썸네일·편집 화면·JPEG에서 같은 옵션을 쓴다. 기존 수동 프리셋과 기존 즐겨찾기는 종전 렌더 경로를 쓰고 새 추천으로 저장한 즐겨찾기는 옵션을 함께 저장한다.
- 저장소 키 `studio-taste-v1`, `iphone-photo-looks-v1`, `photo-ai-history/images`는 유지했다. PWA 캐시는 `correction-recipe-v19-local-quality`다. 앱 캐시 갱신은 사용자 저장소를 건드리지 않는다. GPT 변환 UI와 Cloudflare Worker 파일은 이번 변경에 포함되지 않는다.

## 검증 결과

- 사진 74장에 같은 장면 기준을 적용한 CPU ONNX 비교. 주 장면 일치 V18 **70/74** → V19 **73/74**, 복합 장면 사진에서 필요한 태그 전체 일치 **2/28** → **27/28**. 인물 판독 대상 72장 중 인물이 있는 사진 28장 검출 **11/28** → **28/28**, 인물이 없는 사진 44장 오탐 **3/44** → **0/44**. 인물이 너무 작아 테스트 사본에서 판독이 어려웠던 2장은 인물 점수에서 제외했다. 단일 작업용 샘플에 대한 결과이며 일반 정확도를 나타내지 않는다.
- `test/scene-fixtures.json`에 Wikimedia Commons 원본 주소, 저자, 라이선스, 판정 기준, V18 결과를 남겼다. 이미지 원본과 편집본은 저장소에 넣지 않았다. 재현하려면 목록의 사진을 `<id>.jpg`로 준비하고 EXIF 방향을 적용한 뒤 긴 변 900px 이내로 맞춘다. Node 22 이상과 Transformers.js 3.5.2로 `node test/scene-benchmark.mjs <사진 폴더>`를 실행한다. `PHOTO_MODEL_DIR`로 오프라인 가중치 경로를 지정할 수 있다. 텍스트 프롬프트를 바꾼 후에는 `node test/generate-scene-prototypes.mjs`를 실행한다.
- Chromium에서 공개 사진 14장의 원본과 V18·V19의 자연스럽게 및 추천 3종을 렌더링하고 결과를 나란히 확인했다. 역광 사진의 얼굴·옷, 음식의 따뜻한 색, 바다와 노을의 채널 포화, 야경의 어두운 부분과 조명, 건축물과 풍경의 윤곽을 살폈다. 같은 V19 값으로 렌더링한 56개 프레임에서 WebGL과 Canvas 2D의 평균 절대 차이는 최대 0.056(채널 0~255)이었다.
- 최신 테스트는 `node test/chips.js`, `node test/studio-diagnose.js`, `node test/scene-selection.mjs`, `node test/studio-render.js`다. V18 저장소의 진단 테스트에는 색만으로 인물과 노을을 추정하던 예전 기준이 남아 있어 새 동작에 맞게 바꿨다. 작은 조명 비율, 역광, 불확실한 인식, 기존 저장 경험, 장면별 실제 수치 범위를 검증한다.
- Chromium의 모바일 크기 창에서 CDN·Hugging Face 실제 다운로드와 브라우저 WASM 추론을 검증했다. 이 환경에서 첫 사진 분석 약 41초, 추가 사진 6장 약 0.9~1.5초였다. 속도는 기기와 네트워크에 따라 달라진다.
- V18에서 V19 서비스 워커로 실제 전환한 테스트에서 앱이 자동으로 새로고침되고 구 버전 앱 캐시가 정리됐다. 기존 즐겨찾기, 레시피와 IndexedDB 생성 기록은 모두 보존됐다. 브라우저에서 연속 선택, 잘못된 JPEG 후 재선택, 수동 노이즈 감소·초기화, 전후 비교, JPEG 다운로드, 즐겨찾기 저장, 기존 AI 기록 보기·다운로드 및 오프라인 기본 추천을 확인했다. 보정과 분석 중 사진 전송 요청은 없었다.

- 운영 코드 커밋은 `ac7685f3fdc119d6b2f434bed4b4e6200feeb6d4`다. 운영 주소의 주요 파일 8개가 검증본과 일치했다. Chromium에서 V19 캐시, 음식+인물 분석, 추천 카드 적용을 확인했다. Linux WebKit의 iPhone 화면 설정에서도 같은 사진의 음식+인물 태그와 후보 4개를 확인했다. [GitHub Pages 배포 기록](https://github.com/JS-0823/-/actions/runs/47548976543)

## 남은 확인

- 오래된 실내 식사 사진 한 장은 인물·실내까지만 인식했다. 오래된 동굴 단체 사진 한 장은 인물 태그만 표시하고 주 장면 판단을 보류했다. 먼 피사체, 특이한 구도, 흐린 야경, 희소한 장면은 추가 표본을 모아야 한다.
- 실제 iPhone Safari/PWA, Android Chrome/Samsung Internet의 초기 분석 시간·메모리 및 네이티브 사진 저장은 실기기 확인이 필요하다. 가족 인증을 사용하는 실제 유료 GPT 변환은 이번 테스트에서는 실행하지 않았다.
