import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PLANES, PLANE_BY_ID, getPlane, MAX_STREAMS, gunLayout, gunsUpgradeDesc, armorUpgradeDesc, planeStats, planeRatings,
} from '../src/planes.js';
import { emptyUpgrades, UPGRADES } from '../src/save.js';

const maxed = () => Object.fromEntries(UPGRADES.map((u) => [u.id, u.max]));
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);

test('six aircraft, the Hawk free and each one dearer than the last', () => {
  assert.deepEqual(PLANES.map((p) => p.id), ['hawk', 'viper', 'thunder', 'raptor', 'specter', 'nova']);
  assert.equal(PLANES[0].price, 0);
  for (let i = 1; i < PLANES.length; i++) assert.ok(PLANES[i].price > PLANES[i - 1].price);
});

test('an unknown plane id falls back to the Hawk', () => {
  assert.equal(getPlane('nova'), PLANE_BY_ID.nova);
  assert.equal(getPlane('zeppelin'), PLANES[0]);
  assert.equal(getPlane(undefined), PLANES[0]);
});

test('missile and bomb salvos match what the README says each plane does', () => {
  const salvos = Object.fromEntries(PLANES.map((p) => [p.id, [p.salvo, p.bombSalvo]]));
  assert.deepEqual(salvos, {
    hawk: [1, 1], viper: [1, 1], thunder: [1, 2], raptor: [2, 1], specter: [2, 2], nova: [3, 3],
  });
});

test('only the Viper and the Specter repair themselves, the Specter fastest', () => {
  const repairing = PLANES.filter((p) => p.regen > 0).map((p) => p.id);
  assert.deepEqual(repairing, ['viper', 'specter']);
  assert.ok(PLANE_BY_ID.specter.regen > PLANE_BY_ID.viper.regen);
});

test('upgrades never change how many missiles or bombs are released at once', () => {
  for (const p of PLANES) {
    const s0 = planeStats(p, emptyUpgrades());
    const s5 = planeStats(p, maxed());
    assert.equal(s5.salvo, s0.salvo);
    assert.equal(s5.bombSalvo, s0.bombSalvo);
  }
});

test('Cannon Caliber adds barrels at levels 2 and 4, up to three', () => {
  const hawk = PLANE_BY_ID.hawk;
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((l) => gunLayout(hawk, l).streams), [1, 1, 2, 2, 3, 3]);
  const viper = PLANE_BY_ID.viper;
  assert.deepEqual([0, 2, 4].map((l) => gunLayout(viper, l).streams), [2, 3, 3]);
});

test('barrels beyond the cap become heavier rounds, so no plane loses firepower', () => {
  assert.equal(MAX_STREAMS, 3);
  for (const p of PLANES) {
    for (let l = 0; l <= 5; l++) {
      const { streams, damageMult } = gunLayout(p, l);
      const raw = p.streams + (l >= 2) + (l >= 4);
      assert.ok(streams <= MAX_STREAMS);
      close(streams * damageMult, raw);
    }
  }
  close(gunLayout(PLANE_BY_ID.nova, 0).damageMult, 4 / 3);
});

test('upgrade descriptions match what the airframe actually gains', () => {
  assert.match(gunsUpgradeDesc(PLANE_BY_ID.hawk), /Lv 2 and Lv 4/);
  assert.match(gunsUpgradeDesc(PLANE_BY_ID.viper), /Third barrel at Lv 2/);
  assert.match(gunsUpgradeDesc(PLANE_BY_ID.raptor), /Already fitted/);
  assert.match(gunsUpgradeDesc(PLANE_BY_ID.nova), /Already fitted/);
  for (const p of PLANES) assert.equal(armorUpgradeDesc(p).includes('self-repair'), p.regen > 0, p.id);
});

test('each upgrade level does what its card says', () => {
  const p = PLANE_BY_ID.viper;
  const base = planeStats(p, emptyUpgrades());
  const up = (id, lvl) => planeStats(p, { ...emptyUpgrades(), [id]: lvl });
  assert.equal(base.maxHp, 120);
  assert.equal(up('armor', 2).maxHp, 180); // +25% per level
  close(up('armor', 5).regen, p.regen * 2); // and faster self-repair
  assert.equal(up('missiles', 3).missiles, p.missiles + 6);
  assert.equal(up('bombs', 2).bombs, p.bombs + 4);
  assert.ok(up('bombs', 2).bombRadius > base.bombRadius);
  assert.ok(up('rate', 1).fireInterval < base.fireInterval);
  assert.equal(up('engine', 1).speed, p.speed + 3);
  assert.ok(up('guns', 1).gunDamage > base.gunDamage);
  assert.equal(base.tracer, p.tracer);
});

test('self-repair stays zero on planes without it, however much armour', () => {
  assert.equal(planeStats(PLANE_BY_ID.nova, maxed()).regen, 0);
});

test('hangar ratings stay within 0..1 and never fall with an upgrade', () => {
  for (const p of PLANES) {
    const lo = planeRatings(p, emptyUpgrades());
    const hi = planeRatings(p, maxed());
    for (const k of ['hull', 'fire', 'speed', 'ordnance']) {
      assert.ok(lo[k] > 0 && lo[k] <= 1, `${p.id} ${k}`);
      assert.ok(hi[k] >= lo[k] && hi[k] <= 1, `${p.id} ${k}`);
    }
  }
});
