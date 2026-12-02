/* Character Level & Equipment Build Cap Milestones panel on the Character page.
   Replaces the legacy Class / Sub-class / Weapon / Element Mastery bonus panel. */
(() => {
  'use strict';
  const STATS = [['hp', '生命'], ['atk', '攻擊'], ['def', '防禦']];
  const num = v => Math.round((Number(v) || 0) * 100) / 100;
  const statText = b => STATS.filter(([k]) => (Number(b?.[k]) || 0) > 0).map(([k, n]) => `${n} +${num(b[k])}`).join('、') || '無';

  function emphasis(rows, j) {
    const avg = k => rows.reduce((n, r) => n + (Number(r?.[k]) || 0), 0) / Math.max(1, rows.length);
    let best = null, ratio = 0;
    for (const [k, n] of STATS) {
      const a = avg(k), r = a > 0 ? (Number(rows[j]?.[k]) || 0) / a : 0;
      if (r > ratio) { ratio = r; best = n; }
    }
    return ratio >= 1.3 ? '偏重' + best : '均衡';
  }

  function panelHTML() {
    const h = playerHero();
    if (!h || h.companionId !== undefined) return '';
    const lp = globalThis.EmberwildStages?.characterLevelProgress?.(h) || { level: 1, maxLevel: 10, current: 0, next: 120, capped: false, pct: 0 };
    const cap = globalThis.EmberwildStages?.equipmentSkillSlotCap?.(h) || 1;
    const rows = GAMEPLAY_SETTINGS.skills?.mastery?.classBonus || [];
    const perLevel = rows[h.job] || { hp: 5, atk: 1, def: 1 };
    const totalBonus = typeof classMasteryBonus === 'function' ? classMasteryBonus(h) : { hp: 0, atk: 0, def: 0 };
    const slotted = globalThis.__EMBERWILD_SKILLS?.gearSkillSlots?.(h) || [];
    const mCfg = GAMEPLAY_SETTINGS.skills?.mastery || {};
    const normalXp = Math.max(0, Math.floor(Number(mCfg.monsterKillXp ?? 1)));
    const eliteXp = Math.max(0, Math.floor(Number(mCfg.eliteKillXp ?? 3)));
    const bossXp = Math.max(0, Math.floor(Number(mCfg.bossKillXp ?? 10)));
    const milestones = [
      { lv: 1, slots: 1, desc: '開局解鎖第 1 個怪物專屬裝備技能格' },
      { lv: 10, slots: 2, desc: '人物達 Lv.10，同時啟用 2 個裝備技能' },
      { lv: 20, slots: 3, desc: '人物達 Lv.20，解鎖完整 3 格構築上限' }
    ];

    return `<section class="panel class-mastery-bonus-panel char-level-panel" aria-label="人物等級與構築上限">
      <div class="row">
        <h2>人物等級與裝備構築上限</h2>
        <span class="tag">人物等級 Lv.${lp.level} / ${lp.maxLevel}</span>
      </div>
      <p class="small">掛機戰鬥擊敗怪物時，上陣全員皆固定獲得人物經驗（一般怪物 ${normalXp}、菁英 ${eliteXp}、BOSS ${bossXp}，目前等級上限 Lv.${lp.maxLevel}）。每升 1 級提供白字基礎屬性（${esc(statText(perLevel))}），並於關鍵等級解鎖主角的裝備技能格上限。</p>
      <div class="player-exp-bar" role="progressbar" aria-label="人物等級經驗進度" aria-valuemin="0" aria-valuemax="${lp.capped ? 1 : Math.max(1, lp.next)}" aria-valuenow="${lp.capped ? 1 : lp.current}">
        <div class="player-exp-fill" style="width:${lp.pct}%"></div>
        <span class="player-exp-text">${lp.capped ? `人物等級已達上限（Lv.${lp.maxLevel}）` : `${lp.current.toLocaleString()} / ${lp.next.toLocaleString()} EXP`}</span>
      </div>
      <p class="mastery-bonus-total">目前等級白字基礎加成：<b>${esc(statText(totalBonus))}</b> · 裝備技能格已裝載 <b>${slotted.length} / ${cap}</b></p>
      <div class="char-level-milestones">${milestones.map(m => `
        <article class="char-milestone-card ${lp.level >= m.lv ? 'is-reached' : ''}">
          <b>Lv.${m.lv} → 裝備技能格 ${m.slots} 格</b>
          <small>${esc(m.desc)}</small>
          <span class="small ${lp.level >= m.lv ? 'gold' : ''}">${lp.level >= m.lv ? '已達成' : m.lv > lp.maxLevel ? '待上限開放' : `尚需 ${m.lv - lp.level} 級`}</span>
        </article>`).join('')}
      </div>
    </section>`;
  }

  const base = characterView;
  characterView = function () {
    const html = base();
    const h = playerHero(), plan = globalThis.__EMBERWILD_TEAMS?.plan?.();
    if (!h || plan?.job === null) return html;
    const panel = panelHTML();
    if (!panel) return html;
    return html.startsWith('<div class="readability-page character-reading-page">') && html.endsWith('</div>')
      ? html.slice(0, -6) + panel + '</div>'
      : html + panel;
  };
  globalThis.__EMBERWILD_CLASS_MASTERY_BONUS_UI = { panelHTML, emphasis };
})();
