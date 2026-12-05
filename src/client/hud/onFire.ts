// You're on fire: flickering flames up the screen's edges and a warning to move, while your own
// person carries the burning flag (server systems/projectiles.ts updateFires; protocol PF.burning).
import './onFire.css';

export class OnFire {
  private root: HTMLElement;
  private on = false;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'hud-onfire';
    const say = document.createElement('div');
    say.className = 'hud-onfire-say';
    say.innerHTML = '<b>You\'re on fire!</b><span>Get clear of the flames, or into water</span>';
    this.root.appendChild(say);
    // Under the rest of the HUD, like the hurt edges.
    parent.prepend(this.root);
  }

  set(burning: boolean): void {
    if (burning === this.on) return;
    this.on = burning;
    this.root.classList.toggle('on', burning);
  }
}
