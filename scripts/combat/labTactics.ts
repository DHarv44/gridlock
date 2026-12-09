// Opt-in local drill: real attack task and movement/fire step, no city perception or persistent NPCs.
import { PEDS, weaponIndex } from '../../src/shared/packs';
import { spawnPed } from '../../src/server/game/factory';
import { attack, setTask } from '../../src/server/game/ai/tasks';
import { stepNpcPed } from '../../src/server/game/systems/movement';
import type { World } from '../../src/server/game/world';
import type { Box2 } from '../../src/shared/world/shapes';
export function labTactics(w: World, boxes: Box2[], x: number, y: number) {
  const arch = PEDS.findIndex(p => p.behaviour === 'civilian' && !p.child && !p.rover);
  const rifle = weaponIndex('rifle');
  const actors = [7, 12].map(dx => {
    boxes.push({ x0: x + dx - 2, x1: x + dx - 1.7, y0: y - 5.6, y1: y - 4.4, h: 1.5 });
    const p = spawnPed(w, arch, x + dx, y - 5, Math.PI);
    p.weapons = [{ w: rifle, clip: 3, ammo: 999 }]; p.wi = 0; p.weaponSeen = p.weapons[0];
    p.hp = 100; p.armor = 0; p.lastHitT = -100;
    return { p, home: { x: p.body.x, y: p.body.y } };
  });
  return {
    ids: actors.map(a => a.p.id),
    step(dt: number) {
      const target = [...w.players.values()].map(pl => w.peds.get(pl.pid)).find(p => p && !p.dead);
      for (const { p, home } of actors) {
        if (p.dead) {
          p.deadT += dt;
          if (p.deadT < 2) continue;
          Object.assign(p.body, { ...home, alt: 0, vx: 0, vy: 0 });
          Object.assign(p, { hp: 100, armor: 0, dead: false, deadT: 0, down: 0, stagger: 0, burning: 0,
            outcomeFinalized: false, reloadT: 0, fireCd: 0, weaponAction: undefined, recoil: undefined,
            crouched: false, crouchAmount: 0, trigger: false, triggerPrev: false });
          p.weapons[0].clip = 3; p.weapons[0].ammo = 999; setTask(p, 'wander');
        }
        if (!target) { p.trigger = false; p.ctl.mx = p.ctl.my = 0; continue; }
        if (p.ai!.target !== target.id || p.ai!.task !== 'attack') setTask(p, 'attack', target.id);
        if (p.down <= 0 && (p.stagger ?? 0) <= 0) attack(w, p, dt);
        else { p.trigger = false; p.ctl.mx = p.ctl.my = 0; }
        stepNpcPed(w, p, dt);
      }
    },
  };
}
