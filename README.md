# Figma UI Diff

[한국어](#한국어) · [English](#english)

## 한국어

Figma에서 선택한 프레임이나 섹션을 구조화된 JSON으로 내보내고, 이전 스냅샷과 노드 ID 기준으로 비교하는 도구입니다. 화면을 스크린샷으로 재구성하지 않고 변경된 화면과 레이어, 속성을 찾는 데 사용합니다.

### 시작하기

1. Figma 데스크톱의 **Plugins → Development → Import plugin from manifest**에서 [`plugin/manifest.json`](plugin/manifest.json)을 불러옵니다.
2. 비교할 프레임 또는 공통 상위 섹션을 선택해 플러그인을 실행한 뒤 JSON을 저장합니다.
3. 저장소 루트에서 Node.js 20 이상으로 실행합니다.

```sh
CACHE="$HOME/.cache/figma-ui-diff/my-project/my-selection"
node scripts/ui.cjs "$CACHE" scan /path/to/ui.json
```

최초 스캔은 비교 기준이 없음을 표시합니다. 결과를 검토한 뒤 기준으로 저장하려면, 스캔 결과의 `snapshot` 값을 사용하세요.

```sh
node scripts/ui.cjs "$CACHE" accept SNAPSHOT_SHA
```

같은 파일에서 같은 범위를 다시 내보내 스캔하면 `diff.jsonl`에 변경분이 기록됩니다. `components.json`에는 컴포넌트와 인스턴스 정보가, `preview.html`에는 JSON 기반 미리보기가 저장됩니다. 미리보기는 원본과 시각적으로 동일하다는 증거가 아닙니다. 디자인 원본과 스냅샷은 로컬 캐시에만 두고, 토큰이나 캐시 데이터를 커밋하지 마세요.

자세한 작업 절차와 Figma API 입력 방법은 [SKILL.md](SKILL.md)를 참고하세요.

## English

Figma UI Diff exports selected Figma frames or sections as structured JSON and compares them with a previous snapshot by node ID. Use it to locate changed screens, layers, and properties without reconstructing screens from screenshots.

### Getting started

1. In Figma Desktop, choose **Plugins → Development → Import plugin from manifest** and open [`plugin/manifest.json`](plugin/manifest.json).
2. Select the frames or a common parent section, run the plugin, and save the JSON.
3. From the repository root, run the CLI with Node.js 20 or later.

```sh
CACHE="$HOME/.cache/figma-ui-diff/my-project/my-selection"
node scripts/ui.cjs "$CACHE" scan /path/to/ui.json
```

On the first scan, there is no baseline. After reviewing the output, use the returned `snapshot` value to accept it as the baseline.

```sh
node scripts/ui.cjs "$CACHE" accept SNAPSHOT_SHA
```

Export the same selection from the same file and scan again to write changes to `diff.jsonl`. The CLI also writes component and instance details to `components.json` and a JSON-based preview to `preview.html`. The preview does not establish visual parity with Figma. Keep design exports and snapshots in a local cache, and do not commit tokens or cached data.

See [SKILL.md](SKILL.md) for the full workflow and the Figma API input option.
