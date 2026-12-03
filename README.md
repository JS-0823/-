# 보정 레시피 (PWA)

아이폰 사진 앱에 넣을 보정 값을, 이 기기에서만 사진을 살펴보고 추천하는 웹 앱입니다. 서버로 사진을 보내지 않습니다.

## 아이폰 홈 화면에 넣기

1. Safari로 이 앱의 HTTPS 주소를 엽니다.
2. 공유 버튼(네모와 화살표)을 누릅니다.
3. **홈 화면에 추가**를 누릅니다.
4. 이름은 '보정'으로 두고 추가합니다.

홈 화면 아이콘에서 열리면 전체 화면(standalone)으로 동작하고, 한 번 열면 오프라인에서도 쓸 수 있습니다.

## 이 폴더를 직접 열 때

정적 파일만 있으면 됩니다. 예:

```bash
python3 -m http.server 8080
```

그다음 같은 Wi-Fi의 아이폰에서 컴퓨터 주소로 엽니다. `file://`로 파일을 직접 열면 일부 기능(서비스 워커, 홈 화면 설치)이 동작하지 않습니다.

## GitHub Pages로 계속 쓰기 (권장, 무료)

1. GitHub 계정으로 저장소를 만듭니다 (예: `camera-pwa`).
2. 이 폴더의 파일(`index.html`, `app.js`, `styles.css`, `manifest.json`, `sw.js`, `icons/`)을 저장소 루트에 올립니다.
3. Settings → Pages → Deploy from branch → `main` / root 를 켭니다.
4. 주소는 `https://<아이디>.github.io/<저장소>/` 형태입니다. 이 저장소(`JS-0823/-`)는 `main` 브랜치 루트에서 `https://js-0823.github.io/-/` 로 배포합니다. 루트의 `.nojekyll`은 Jekyll이 파일을 건너뛰지 않게 합니다.

