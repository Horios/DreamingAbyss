# 文件索引

目前仍適用的規範與系統說明列在下面。檔名帶日期的文件、`*-report.md`、`*-audit.md`、`handoff-*.md`，以及根目錄的兩份 `*_REPORT.md` 都是當時的紀錄，內容不隨版本更新，提到的檔案或函式可能已經不存在。

| 文件 | 內容 |
| --- | --- |
| `../CLAUDE.md`、`../AGENTS.md` | id 引用規則、全域函式的寫法 |
| `../DEVELOPMENT.md` | 每個版本的開發紀錄 |
| `TESTING_POLICY.md` | 測試規範（取代 `REGRESSION_TESTS.md`） |
| `TALENT_TREE.md` | 天賦樹 |
| `TEXT_OVERRIDES.md` | 畫面文字覆寫 |
| `monster-design.md` | 怪物與 BOSS 關卡設定 |
| `../tools/balance-sim/README.md` | 平衡模擬工具 |

`LIFE_SKILLS.md` 說明的生活技能已在 v0.216 移除。

比對改動前後的畫面、存檔與戰鬥結果，用 `node tools/behavior-snapshot.cjs`；查詢函式的步驟，用 `node tools/override-map.cjs 函式名`。
