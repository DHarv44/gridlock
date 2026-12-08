// Combat feedback is driven by actual server losses and outcomes, never proximity or notice wording.
import { UNARMED } from '../../shared/packs';
import { Mode, type YouState } from '../../shared/protocol';
import { ACTION, actionLabel, actionProgress } from '../../shared/sim/weaponAction';
import { pelletSpread } from '../../shared/sim/recoil';
import { gunStats } from '../../shared/weaponParts';
import type { Sound } from '../audio/sound';
import type { Crosshair } from '../hud/crosshair';
import { HurtEdge } from '../hud/hurtEdge';
import type { EntityStore } from '../net/entities';
import { eyeKick } from '../render/eyeKick';
import { markFoe } from './foes';
import type { OwnRecoil } from './ownRecoil';
import { CombatFeedback } from './combatFeedback';
import { CombatTelemetry } from './combatTelemetry';

export class CombatFeel {
  readonly hurt: HurtEdge;
  readonly telemetry = new CombatTelemetry();
  private feedback = new CombatFeedback();
  pid = 0;
  private me = { x: 0, y: 0 };
  private facing: number | null = null;
  private phase = '';
  flinch: (pid: number, x: number, y: number) => void = () => {};
  constructor(root: HTMLElement, _store: EntityStore, private sound: Sound, private crosshair: Crosshair) {
    this.hurt = new HurtEdge(root);
  }
  /** Whole snapshot: order-independent grouping makes eight pellets one clear confirmation. */
  events(events: number[][]): void {
    this.telemetry.identity(this.pid);
    const batch = this.feedback.accept(events, this.pid);
    this.telemetry.observeShots(events, this.pid);
    for (const d of batch.damage) {
      this.telemetry.damage(d, this.pid);
      if (d.on === this.pid) {
        this.hurt.took(d.health + d.armor, d.from);
        this.sound.play('hurt');
        if (d.by && d.by !== this.pid) markFoe(d.by);
        if (this.facing !== null) {
          const side = d.from ? Math.sin(Math.atan2(d.from.y - this.me.y, d.from.x - this.me.x) - this.facing) : 0;
          eyeKick.flinch(side, 0.4 + (d.health + d.armor) / 40);
        }
      } else this.flinch(d.on, d.from?.x ?? d.x, d.from?.y ?? d.y);
    }
    for (const o of batch.outcomes) this.telemetry.outcome(o, this.pid);
    for (const kind of batch.confirmations) {
      this.crosshair.confirm(kind);
      this.sound.play({ hit: 'hitmark', armor: 'armormark', head: 'headmark', break: 'breakmark', down: 'downmark', kill: 'killmark' }[kind]);
    }
  }
  frame(dt: number, you: YouState | null, me: { x: number; y: number } | null, facing: number | null, speed: number, aimed: boolean, recoil: OwnRecoil): { weapon: boolean; gun: boolean } {
    if (me) { this.me.x = me.x; this.me.y = me.y; eyeKick.at.x = me.x; eyeKick.at.y = me.y; }
    this.facing = facing; this.hurt.update(dt, me, facing); this.telemetry.state(you);
    const held = you?.w[you.wi];
    const weapon = !!held && held[0] !== UNARMED && you!.mode === Mode.Foot;
    const spec = weapon ? gunStats(held![0], held!.slice(4)) : null;
    const gun = !!spec && spec.kind !== 'melee';
    if (spec && gun) this.crosshair.spread(spec.kind === 'hitscan' ? recoil.cone(spec, speed, 6.5, aimed) + pelletSpread(spec) : spec.spread);
    const a = you?.wa;
    this.crosshair.reloading(a ? actionProgress(a) : -1);
    this.crosshair.action(actionLabel(a));
    const phase = a ? `${you!.pid}:${you!.wi}:${a[0]}` : '';
    if (phase !== this.phase && a && a[0] !== ACTION.equip) this.sound.play(a[0] === ACTION.settle ? 'reloadload' : 'reloadstart');
    this.phase = phase;
    return { weapon, gun };
  }
}
