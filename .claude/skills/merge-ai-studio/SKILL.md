---
name: merge-ai-studio
description: 把 ai-studio 分支的新提交合併進測試版 chatgpt-dev、補上 Preview 版號與開發紀錄、跑相關測試後推送觸發部署。使用者說「合併 ai-studio」「把 ai-studio 推到測試版」時使用。
---

# 合併 ai-studio 到測試版

測試版分支是 `chatgpt-dev`。推送到 `chatgpt-dev` 會觸發 `.github/workflows/deploy-preview.yml`：先跑 `test-skill-gems.yml`，通過後才部署 Pages。版號沒更新會讓 `scripts/check-preview-version.cjs` 失敗，部署就會中止。

**每一個推到 `chatgpt-dev` 的提交都必須比前一個提交升一版**，包括只改文件、skill 或測試的提交。升版分兩種，由當下改版的 AI 判斷（規則見 `DEVELOPMENT.md` 的「Preview 版號規則」）：

- 一般改版：主號加 1、尾碼歸零，`v0.291` 或 `v0.291.02` → `v0.292`。
- 小改動：尾碼加 1，`v0.291` → `v0.291.01` → `v0.291.02`。

CI 逐一檢查推送範圍內的提交。推送前若遠端多了別人的提交，合併後要確認最終版號仍比遠端最新提交大，必要時再升一版。

## 步驟

1. **同步**
   ```bash
   git fetch origin
   git checkout chatgpt-dev && git pull --ff-only origin chatgpt-dev
   git log --oneline origin/chatgpt-dev..origin/ai-studio
   ```
   沒有新提交就回報「沒有需要合併的內容」並結束。

2. **合併**：`git merge --no-edit origin/ai-studio`。
   - 有衝突時：`index.html` 的快取參數取較新的日期；程式碼衝突要讀懂雙方意圖再解，解不了就 `git merge --abort` 並回報衝突檔案。

3. **檢查版號**：讀 `data/preview-version.json`（格式 `{"version":"v0.NNN"}` 或 `{"version":"v0.NNN.PP"}`，檔尾沒有換行）。
   - 和合併前的 `chatgpt-dev` 相同 → 依改動大小升主號或尾碼，用 `echo -n '{"version":"v0.NNN"}' > data/preview-version.json` 寫入。
   - ai-studio 已經自己升版 → 確認只升了一步，且沒有和 `chatgpt-dev` 重複。

4. **補開發紀錄**：在 `DEVELOPMENT.md` 檔尾加一節，格式參照前幾節：
   ```markdown
   ## v0.NNN 合併 ai-studio <功能簡述>

   合併 `ai-studio` 的 `<短 SHA>`（<原提交訊息>）。

   - `<檔案>`：<改了什麼>
   ```
   用 `git diff ORIG_HEAD..HEAD --stat` 和各提交的 diff 寫，只寫事實。

5. **驗證**
   版號檢查腳本比對的是工作目錄與 `HEAD^`，所以要在**提交之後**執行（見步驟 6），提交前跑會得到錯誤的結果。
   這一步先挑和這次改動有關的測試跑：新增或修改的 `tests/*.cjs`，加上改到的模組對應的測試（用 `grep -l <模組檔名> tests/*.cjs` 找）。改到 CSS 版面時加跑 `tests/responsive-shell.browser.test.cjs tests/mobile-layout.browser.test.cjs tests/ui-layout.browser.test.cjs`。
   ```bash
   timeout 500 node --test --test-concurrency=2 <測試檔...> 2>&1 | grep -E "^# (tests|pass|fail)|^not ok"
   ```
   - 不要跑 `npm test` 完整套件，這個環境會逾時。
   - 其他失敗：用 `git stash` 或切到合併前的提交跑同一個測試，判斷是 ai-studio 帶進來的還是原本就壞。ai-studio 帶進來的過時斷言可以修正，並寫進開發紀錄。

6. **提交並推送**
   ```bash
   git add -A
   git commit -m "v0.NNN: 合併 ai-studio <功能簡述>"
   node scripts/check-preview-version.cjs
   git push origin chatgpt-dev
   ```
   commit 訊息依照工作階段要求加上 attribution 行。不要強制推送。
   推送被拒時：`git fetch origin chatgpt-dev && git merge --no-edit FETCH_HEAD`，再看 `data/preview-version.json` 是否仍比遠端版號大，不夠就再升一步（通常用尾碼）、補紀錄後再推。

7. **回報**：合併了哪些提交、新版號、測試結果（含忽略的環境失敗）、推送後的 SHA。可以用下面的指令查 CI：
   ```bash
   gh api "repos/horios/dreamingabyss/actions/runs?branch=chatgpt-dev&per_page=3" --jq '.workflow_runs[]|[.name,.status,.conclusion,.head_sha[:7]]|@tsv'
   ```
