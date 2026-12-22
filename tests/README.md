# 測試

開發初期只保留底層測試，規範見 `../docs/TESTING_POLICY.md`。

```sh
npm ci
npm test
```

- `npm test` 執行 `tests/*.test.cjs`，在 Node 中跑完，不需要瀏覽器，也不需要平衡器倉庫。
- 每個測試檔只讀取遊戲的模型模組（`js/**/**-model.js` 等匯出 `module.exports` 的檔案）、`data/` 資料與必要的 `node:vm` 最小替身，不載入完整 `index.html`。
- 新增測試檔放在 `tests/` 並以 `.test.cjs` 結尾即自動納入 `npm test` 與 CI。
- `runtime.cjs` 只供 `tools/` 下的手動診斷工具使用，測試檔不得引用。
- 測試使用發布資料時只檢查規則（引用有效、公式關係），不寫死名稱、數量、id 清單或數值；合法的平衡修改不應使測試失敗。唯一例外是程式直接寫出的地圖 id（等級上限），資料改 id 時測試會提醒同步修改程式。
- 不比對原始碼字串。「不得以位置引用資料」的掃描集中在 `../scripts/check-no-index-refs.cjs`，由 `id-contract.test.cjs` 執行。
