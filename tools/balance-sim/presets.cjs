// class presets: weapons A/B, armor, offhand by tier
const P = {
  0: {
    w1: ['long-sword', 'great-axe'],
    w10: ['wild-steel-sword', 'rockbreaker-axe'],
    a: ['iron-armor', 'wasteland-heavy-armor'],
    o: ['leather-shield', 'cast-steel-shield'],
    act: { 3: ['warrior-heavy-strike'], 5: ['warrior-heavy-strike', 'warrior-taunt'], 10: ['warrior-heavy-strike', 'warrior-taunt'] },
  },
  1: {
    w1: ['wooden-staff', 'crystal-orb'],
    w10: ['sandcrystal-staff', 'rune-orb'],
    a: ['cloth-robe', 'sandwalker-robe'],
    o: ['spellbook', 'wild-grimoire'],
    act: { 3: ['mage-fireball', 'mage-curse'], 5: ['mage-fireball', 'mage-curse'], 10: ['mage-fireball', 'mage-curse', 'mage-searing-ray'] },
  },
  2: {
    w1: ['longbow', 'hand-crossbow'],
    w10: ['windhunter-bow', 'rapid-crossbow'],
    a: ['leather-vest', 'windrunner-armor'],
    o: ['leather-quiver', 'reinforced-quiver'],
    act: {
      3: ['archer-multishot', 'archer-arrow-rain'],
      5: ['archer-multishot', 'archer-arrow-rain'],
      10: ['archer-multishot', 'archer-freeze-trap', 'archer-arrow-rain'],
    },
  },
  3: {
    w1: ['scepter'],
    w10: ['holy-silver-scepter'],
    a: ['cloth-robe', 'sandwalker-robe'],
    o: ['holy-emblem', 'silver-emblem'],
    act: {
      3: ['priest-holy-light', 'priest-healing-prayer'],
      5: ['priest-holy-light', 'priest-healing-prayer'],
      10: ['priest-holy-light', 'priest-healing-prayer', 'priest-holy-prison'],
    },
  },
};
const ACC = {
  ring: ['wooden-ring', 'forged-copper-ring'],
  hp: ['wooden-bracer', 'forged-iron-bracer'],
  crit: ['bracelet', 'spirit-stone-bracelet'],
  sigil: ['hardwood-sigil', 'crystal-sand-sigil'],
};
const NAME = ['戰士', '法師', '弓手', '牧師'];
const COMPS = { solo: {}, irene: { irene: 1 }, lorne: { lorne: 1 }, both: { irene: 1, lorne: 1 } };
// o:{job,level,tier:0|1,weapon:0|1,plus,comp,acc:[a,b],charm:true,tal,tokens:{irene:[id,q],lorne:[id,q]},skills,potions,clears,gems}
function cfg(o) {
  const p = P[o.job],
    t = o.tier,
    plus = o.plus ?? 3,
    g = [];
  const G = (f, extra) => ({ f, plus, ...(o.gems ? { gems: o.gems } : {}), ...extra });
  g.push(o.weaponSpec || G((t ? p.w10 : p.w1)[o.weapon || 0]));
  g.push(o.armorSpec || G(p.a[t]));
  g.push(o.offSpec || G(p.o[t]));
  for (const a of o.acc || ['charm', 'ring'])
    g.push(
      a === 'charm'
        ? { f: 'journey-charm', plus: o.charmPlus ?? plus, gems: o.charmGems || [0, 0] }
        : typeof a === 'object'
          ? { plus, ...a }
          : ACC[a]
            ? G(ACC[a][t])
            : { f: a, plus, ...(o.gems ? { gems: o.gems } : {}) },
    );
  const comps = {};
  const c = COMPS[o.comp || 'irene'];
  const q = o.tq ?? (o.level >= 10 ? 1 : 0);
  if (c.irene) {
    const k = o.tokens?.irene || ['prayer', q];
    comps.irene = { token: k[0], q: k[1], plus: k[2] ?? o.tplus ?? 0, extract: k[3] || undefined, ...(k[4] !== undefined ? { gem: k[4] } : {}) };
    if (k[0] === null) comps.irene = {};
  }
  if (c.lorne) {
    const k = o.tokens?.lorne || ['guardian', q];
    comps.lorne = { token: k[0], q: k[1], plus: k[2] ?? o.tplus ?? 0, extract: k[3] || undefined, ...(k[4] !== undefined ? { gem: k[4] } : {}) };
    if (k[0] === null) comps.lorne = {};
  }
  const GA = {
    'wolf-fang-pendant': 'wolf-double-bite',
    'living-core-talisman': 'living-core-renewal',
    'vine-staff': 'living-core-renewal',
    'venom-quiver': 'venom-arrow',
    'eagle-feather-sword': 'sand-call',
    'stone-heart': 'stone-heart-shield',
  };
  const lvk = o.level >= 10 ? 10 : o.level >= 5 ? 5 : 3;
  const ga = [...new Set(g.map((x) => GA[x.f]).filter(Boolean))].slice(0, o.level >= 10 ? 2 : 1);
  let act = [...(o.act || p.act[lvk])];
  if (!o.noGearActive && ga.length) act = [...ga, ...act].slice(0, 3);
  const proc =
    o.proc ||
    (o.level >= 10 && o.job === 0
      ? ['warrior-unyielding']
      : (o.acc || ['charm']).includes('charm') && !o.noEcho
        ? ['tutorial_echo']
        : o.level >= 10 && o.job === 0
          ? ['warrior-unyielding']
          : []);
  return {
    job: o.job,
    level: o.level,
    clears: o.clears ?? (t ? 1 : 0),
    gear: g,
    comps,
    talents: o.tal || { class: Math.min(10, o.level) },
    skills: { active: act, proc },
    potions: o.potions ?? 0,
    diff: o.diff || 0,
    ...(o.gearSkills
      ? { gearSkills: o.gearSkills }
      : ga.length
        ? {
            gearSkills: [
              ...ga,
              ...(proc.includes('tutorial_echo') ? ['tutorial_echo'] : []),
              ...g
                .map((x) => ({ 'ancient-heart-bracer': 'ancient-heart-revival', 'gel-charm': 'gel-mending', 'thief-gloves': 'pickpocket' })[x.f])
                .filter(Boolean),
            ].slice(0, o.level >= 10 ? 2 : 1),
          }
        : {}),
  };
}
module.exports = { P, ACC, NAME, COMPS, cfg };
