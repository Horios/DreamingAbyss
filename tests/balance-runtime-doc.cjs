'use strict';
// 測試輔助（非測試檔）：發布的平衡資料以職業 id 引用職業，遊戲載入時轉成執行期位置。
// 直接驗證純模型的測試用這份已轉換的資料，與遊戲實際傳給模型的內容一致。
const R = require('../js/character/class-refs.js');
module.exports = () => R.toRuntime(structuredClone(require('../data/balance.json')));
