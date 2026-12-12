---
name: figma-ui-diff
description: 피그마(Figma) UI, 프레임, 화면을 HTML/CSS 또는 구조 데이터로 추출하거나, 디자인 변경 화면 탐색, 수정분 동기화, 기존 코드·문서·프레임 부분 수정 요청에 사용한다. 원본을 임의 해석하거나 보정하지 않는다. 노드 ID 기반으로 로컬 비교하고 스크린샷 재구성을 피한다.
---

# Figma UI Diff

기본은 읽기 전용이다. 화면 PNG, 스크린샷 대조, 전체 재생성을 사용하지 않는다. 사용자가 지정한 반영 대상과 범위만 편집한다.

## 원본 일치 필수 조건

최초 추출과 모든 부분 수정에 적용한다. 사용자가 명시한 변경만 예외로 둔다.

- 지정한 Figma 파일·버전·프레임 ID와 인스턴스 상태를 기준으로 삼는다. 같은 파일에서 프레임을 그대로 복제할 때는 원본 노드 복제를 우선한다. 기존 화면의 부분 수정에서는 변경된 노드와 속성만 편집한다.
- 레이어 계층·순서·가시성, 프레임 내부 좌표·크기·간격·정렬·제약, 오토 레이아웃, 색·투명도·테두리·효과, 변수 모드·컴포넌트 변형·오버라이드를 보존한다. 문구·공백·개행·오탈자와 구간별 서체·굵기·행간·자간까지 그대로 유지한다. 임의 반올림, 디자인 개선, 문구 교정, 비슷한 아이콘이나 폰트로 대체하는 작업을 금지한다.
- 원본 속성이나 자산이 부족하면 해당 노드만 추가 조회한다. 그래도 확인할 수 없으면 기존 요소를 유지하고 신규 요소는 보류한다. 독립적으로 확인된 부분은 계속 처리한다. 근사 HTML을 원본이나 최종 납품본으로 사용하지 않는다.
- 같은 프레임 크기와 상태에서 원본 JSON과 결과를 노드별로 대조한다. Figma는 노드를 재조회하고 웹은 실제 DOM의 경계·계산 스타일·텍스트·로드된 서체와 자산을 확인한다. 최초에는 전체 대상, 부분 수정은 변경 노드와 배치 영향을 받는 부모·형제를 검증한다. 비교용 반올림 값 대신 원본 수치를 사용한다.
- 불일치·검증 불가 항목은 노드 ID, 속성, 원본값, 결과값 또는 확인 불가 사유로 보고한다. 검증 범위 밖의 시각적 동일성을 단정하지 않는다. 미해결 항목이 있으면 반영 완료로 처리하거나 기준을 갱신하지 않는다.

## 입력 및 실행

Node.js 20+에서 이 스킬 경로를 S로 놓고 실행한다. D는 프로젝트·파일 키·선택 범위별로 고정한 사용자 전용 캐시 폴더다. 예를 들어 아래처럼 설정한다. 디자인 원문이 저장되므로 저장소에 커밋하지 않는다.

```sh
S="$HOME/.agents/skills/figma-ui-diff"
D="$HOME/.cache/figma-ui-diff/PROJECT/FILE/ROOT"
node "$S/scripts/ui.cjs" "$D" scan "$URL" 12:34 12:56
# 또는
node "$S/scripts/ui.cjs" "$D" scan "$HOME/Downloads/ui.json"
```

- 제공된 JSON이 있으면 먼저 쓴다. 링크 조회는 환경 변수 FIGMA_TOKEN(file_content:read)이 있을 때 사용한다. 토큰은 출력하거나 채팅으로 받지 않는다. ID 생략 시 URL의 node-id를 쓴다. 여러 화면의 추가·삭제 탐색에는 같은 상위 섹션이나 페이지 ID를 지정한다. 범위 전체 구조를 로컬에서 읽으므로 가능한 작은 공통 조상을 쓴다.
- 토큰 없는 경우 Figma 데스크톱 Plugins → Development → Import plugin from manifest에서 plugin/manifest.json을 한 번 등록한다. 프레임 여러 개 또는 공통 섹션을 선택해 UI Diff를 실행한다. 변경 탐색에는 비교용 JSON만 저장한다. HTML이 필요한 경우 아래 기준으로 선택한다. 같은 파일과 선택 범위를 유지한다. 플러그인 JSON에는 파일 키가 없어 서로 다른 파일의 동일 ID를 자동 판별할 수 없다. 입력 방식을 바꾸면 별도 D를 쓴다.
- Figma MCP만 연결되어 있으면 figma-use 지침을 읽고 use_figma에서 대상 노드의 exportAsync({format:'JSON_REST_V1'})를 사용한다. 파일 전달이 지원되면 {roots:[각 결과의 document]}로 로컬 저장하고 scan한다. 큰 원문을 대화에 반환하지 않는다. 파일 전달 불가 시 로컬 플러그인을 안내한다. 접근 실패를 이미지 재구성으로 우회하지 않는다.

## 비교와 부분 반영

1. scan 출력의 snapshot을 보관한다. preview.html은 별도 미리보기다. 최초 initial은 비교 기준이 없다는 뜻이다. 기존 작업이 있다면 이전 JSON 또는 기존 소스의 대응 요소와 먼저 대조한다. 과거 변경 이력을 추측하지 않는다.
2. changed가 0이면 추적 범위 내 변경이 없다는 뜻이다. 원본 일치 검증 요청은 별도로 수행한다. screens는 최대 20건이다. diff.jsonl을 로컬에서 screen, change.id, fields별로 필터링한다. PAGE(CANVAS)·SECTION은 직계 자식별로 묶인다. 중첩 섹션은 parent를 따라 실제 화면을 찾는다. 긴 값은 해시로 표시되므로 필요한 속성만 pending.json과 base.json에서 조회한다. 단일 노드는 아래 명령으로 확인한다. ROOT는 선택한 최상위 ID다.
   ```sh
   node "$S/scripts/ui.cjs" "$D" show ROOT NODE
   ```
3. data-figma-id, 기존 컴포넌트 연결, 상위 경로로 대응 요소를 확인한다. 복제·교체로 ID가 달라진 경우 이름만으로 매칭하거나 삭제하지 않는다. 화면 이동은 무시하며 자동 배치로 연쇄 변경된 offset과 size는 원인 속성을 우선 확인한다. 기존 동작·접근성·로컬 수정은 유지한다. Figma에 쓸 때 figma-use 및 figma-generate-design을 따르고 확인된 노드만 수정한다.
4. 대상별 테스트와 변경 파일 검토 또는 노드 재조회로 검증한다. 최초 기준 확립 또는 전체 범위 반영 성공 후에만 아래 명령으로 기준을 갱신한다. 비교만 요청했거나 미반영 변경이 남으면 기존 기준을 유지한다. 변경 화면, 속성, 미해결 항목과 캐시 위치를 알린다.
   ```sh
   node "$S/scripts/ui.cjs" "$D" accept SNAPSHOT_SHA
   ```

## HTML 출력 선택

- 텍스트는 실제 HTML 문자열과 CSS로 유지한다. 화면 전체나 텍스트 포함 그룹을 SVG로 저장하지 않는다. 아이콘의 벡터 요소와 순수 벡터 도형만 SVG로 추출한다. 기존에 윤곽선으로 변환된 글자는 문자를 추정하지 말고 원본 텍스트를 확인한다.
- **편집용 HTML**은 실행 시점의 JSON 좌표와 저장 시점의 벡터 자산을 사용한다. 사진·비디오·패턴 채우기는 별도 원본 자산이 필요하다. 수정 후 다시 실행한다. editable.html은 고정 크기 DOM이다. CLI preview.html은 JSON만 쓰므로 별도 SVG 자산이 없다. data-review 표시는 일부 검토 대상에만 붙는다. 폰트·줄바꿈·마스크·회전·복합 효과를 확인한다. 두 방식 모두 원본 일치 검증 전에는 동일하다고 보고하지 않는다.
- JSON에 없는 변경은 검출할 수 없다. HTML로 기존 소스 전체를 덮어쓰지 않는다. 렌더러나 템플릿 변경 시 node scripts/build.cjs로 플러그인 UI를 재생성한다.

근거는 [Figma ExportSettingsREST](https://developers.figma.com/docs/plugins/api/ExportSettings/#exportsettingsrest), [파일 노드 API](https://developers.figma.com/docs/rest-api/file-endpoints/), [FigmaToCode의 노드 정규화 및 변환 방식](https://github.com/bernaferrari/FigmaToCode)이다.

## 컴포넌트와 인스턴스 추적

- 플러그인과 링크 조회 모두 roots의 원본 노드 속성을 보존한다. MCP로 직접 저장할 때도 각 document와 함께 metadata[루트 ID]에 응답의 components와 componentSets를 그대로 넣는다.
- scan 결과 components.json 또는 HTML의 script#figma-components에서 nodes를 ID로 조회한다. parentId는 직계 부모, ownerId는 가장 가까운 상위 컴포넌트·세트·인스턴스다. 숨김 노드도 포함한다. data-figma-id, data-figma-type, data-component-id로 DOM과 연결한다.
- metadata[rootId].components[componentId]에서 key와 componentSetId를 찾아 같은 루트의 componentSets에 연결한다. componentProperties, overrides, componentPropertyReferences와 대상 자식의 실제 값을 함께 확인한다. 공통 변경과 개별 재정의를 구분한다. 범위 밖 사용처나 제공되지 않은 원본은 추측하지 않는다.
- diff.jsonl의 metadataChange는 응답 목록의 변화다. 과거 JSON에는 목록이 없어 available이 처음 표시될 수 있다. unavailable만으로 원본 삭제나 인스턴스 분리를 단정하지 않는다.
