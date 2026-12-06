import {validateNation} from '../sdk/validate.mjs';

// Exhibition roster expansion. Original authored craft remain untouched.
// Extra craft are unarmed visual/support instances of the authored support models.
export function expandedSpectatorRoster(nation) {
  if (nation.version === 3) return nation;
  validateNation(nation);
  const support = nation.hulls.filter(h => h.role === 'support');
  if (!support.length) throw Error('expanded roster requires a support model');
  const ids = new Set(nation.hulls.map(h => h.id));
  const extra = Array.from({length: nation.hulls.length * 2}, (_, i) => {
    const source = support[i % support.length];
    let id = 'display-support-' + (i + 1);
    while (ids.has(id)) id += 'x';
    ids.add(id);
    return {id, name: source.name + ' · ' + (i + 2), role:'support',
      parts:['hull','drive'], visual:source.visual,
      ...(source.scale === undefined ? {} : {scale:source.scale}),
      ...(source.forward === undefined ? {} : {forward:source.forward})};
  });
  const result = {...nation, version:3, hulls:[...nation.hulls,...extra]};
  validateNation(result);
  return result;
}
