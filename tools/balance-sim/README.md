# balance-sim：平衡模擬工具

用正式遊戲與正式戰鬥引擎批次量測配裝強度。測試定義見 [`docs/BALANCE_TEST_PLAN_CH2_2026-12-22.md`](../../docs/BALANCE_TEST_PLAN_CH2_2026-12-22.md)。

這些腳本需要 Chromium，不屬於 `npm test`，CI 也不執行。

| 檔案 | 用途 |
| --- | --- |
| `sim.page.js` | 在遊戲頁面內建立隊伍、掛機、挑戰 BOSS |
| `progress.page.js` | 從 Lv1 玩到第二張地圖 BOSS 的進程模擬 |
| `presets.cjs` | 各職業的裝備、技能、信物預設 |
| `runner.cjs` | 多瀏覽器平行執行 |
| `matrix.cjs` | 測試矩陣入口 |
| `progress.cjs` | 進程模擬入口 |
| `drops.cjs` | 以實測擊殺效率抽取掉落，比較兩個版本的 30 分鐘、2／8／24 小時收穫 |

## 使用方式

列出全部矩陣名稱：

```bash
node tools/balance-sim/matrix.cjs
```

跑單一矩陣，第二個參數是平行數：

```bash
node tools/balance-sim/matrix.cjs bosslv 4
```

跑進程模擬（四職業、兩條路線、有無藥水、三組重複）：

```bash
SEEDS=1,2,3 node tools/balance-sim/progress.cjs run 4
```

結果寫到 `.audit-results/balance-sim/`，該目錄不進版本控制。

比較兩個版本的掉落（參數是遊戲目錄與輸出檔，`RUNS` 為重複次數，`SCENE` 可只跑部分情境）：

```bash
RUNS=12 node tools/balance-sim/drops.cjs . .audit-results/balance-sim/drops.json
```

## 注意事項

- 亂數沒有固定種子，重跑的數字會有小幅差異。`SEEDS` 只是重複次數的編號。
- 腳本會在頁面內暫停經驗、存檔與畫面重繪，不會改動 `data/` 的任何檔案。
- `golem`、`icd`（矩陣）與 `XPMUL2`、`GOLEM_ATK`、`GOLEM_HP`（進程模擬）是「試改數值」用的參數，只在記憶體內生效。
- 同時跑多組進程模擬時，請用第三個參數指定不同的輸出檔。
