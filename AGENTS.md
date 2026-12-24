# 遊戲 repo 工作規則

- 測試規範見 `docs/TESTING_POLICY.md`：開發初期只寫底層測試（純函式、公式、資料契約、存檔遷移），不新增瀏覽器、整合、模擬等高階測試。既有高階測試因玩法改動失敗時可刪除或移出預設測試。
- 驗證：`npm test`（只有底層測試，約 2 秒）。CI 也只跑這組加上平衡模組檢查與預覽版號檢查。

# 新寫法規則（id 引用）

技能、地圖、怪物、夥伴、任務一律用穩定的字串 id 互相引用，陣列位置只決定顯示順序。

- R1 每筆技能、地圖、怪物、夥伴都有 id，同類不可重複。
- R2 id 不含位置：禁止 `job1-core7`、`partner10-core17`、`class0-initial0`、`map0` 這類 id，改用 `mage-fireball`、`map-nameless-forest`。
- R3 引用只用 id：夥伴 core/active/proc/support、天賦、掉落、任務、怪物技能指派都存 id。
- R4 屬性寫在條目上：技能用自身 `element`，地圖用自身 `element`、`races`；不得新增位置對照表。
- R5 存檔用 id 物件：`skills: {id: 等級}`、`active: [id]`、`sockets: {技能id: 寶石id}`；冷卻 key 為 `成員:技能id`。裝備詞條與固定屬性指定技能時存 `skillId`；永久解鎖 key 為 `職業:core|support:技能id`；戰鬥效果的 `source` 為成員、`skill` 為技能 id。
- R6 特殊地圖用屬性判斷（`type` 等欄位），禁止 `mi===6` 之類的索引比較。
- R7 刪除就移除，不留 `deleted: true` 佔位；要保存的設計移到不被載入的 `skills-archive.json`。
- R8 查找用 `skillById`、`mapById`、`monsterById`，不用 `byPosition`。

檢查：`tests/id-contract.test.cjs`、`tests/id-save-shape.test.cjs` 與 `node scripts/check-no-index-refs.cjs`。確實需要索引的行加 `// index-ok: 原因` 註解豁免。

# 全域函式的寫法

- S1 每個全域函式只有一個本體。要改行為就改本體，不另寫一份蓋過去。
- S2 其他系統要在同一個函式加上自己的工作，用 `EmberwildSteps.wrap('函式名','步驟名',base=>function(...args){…})`（`js/core/steps.js`）。禁止「先存舊函式再指派新函式」。
- S3 同一個函式有兩個以上步驟時，順序寫在 `js/core/step-order.js`，由內到外；沒列入會直接報錯。
- S4 需要某一步驟以下的版本用 `EmberwildSteps.below(函式名,步驟名)`；只在一段工作期間換掉函式用 `EmberwildSteps.during`。
- S5 平衡資料與存檔由 `published-loader.js` 在所有模組載入後處理一次；模組載入時 `party`、`state` 是 null。
- S6 其他模組的全域函式直接呼叫，不寫 `globalThis.X?.()` 這類存在判斷；模組清單缺檔時遊戲本來就不會啟動。只有瀏覽器與 Node 共用的檔案、選用的瀏覽器功能、可能尚未設定的資料才需要判斷。
- S7 樣式寫在 `css/`，模組不在執行時插入 `<style>`。
- S8 `catch` 不可無聲吞掉遊戲邏輯的錯誤，至少 `console.warn`；能先查詢的狀況（例如時間軸的 `has(id)`）不用例外判斷。

查詢：`node tools/override-map.cjs 函式名` 列出本體與每個步驟的位置。檢查：`tests/steps.test.cjs`。
