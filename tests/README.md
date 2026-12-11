# 測試

開發初期只保留底層測試，規範見 `../docs/TESTING_POLICY.md`。

```sh
npm ci
npm test
```

- `npm test` 執行 `tests/*.test.cjs`，在 Node 中跑完，不需要瀏覽器，也不需要平衡器倉庫。
- 每個測試檔只讀取遊戲的模型模組（`js/**/**-model.js` 等匯出 `module.exports` 的檔案）、`data/` 資料與必要的 `node:vm` 最小替身，不載入完整 `index.html`。
- 新增測試檔放在 `tests/` 並以 `.test.cjs` 結尾即自動納入 `npm test` 與 CI。
- `runtime.cjs`、`headless-runtime.cjs` 只供 `tools/`、`scripts/` 下的手動診斷工具使用，測試檔不得引用。
