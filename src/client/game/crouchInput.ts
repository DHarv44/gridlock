// Device-independent hold/toggle request. The server still decides clearance and stance height.
export class CrouchInput {
  private down = false;
  private on = false;
  private toggle: boolean | undefined;
  private blocked = false;
  reset(): void { this.down = false; this.on = false; this.blocked = true; }
  sample(held: boolean, toggle: boolean, available: boolean): boolean {
    if (this.toggle === undefined) this.toggle = toggle;
    if (!available || toggle !== this.toggle) { this.reset(); this.toggle = toggle; }
    if (!available) return false;
    // After a menu, focus loss, mode change or vehicle entry, require a fresh press.
    if (this.blocked) { if (held) return false; this.blocked = false; }
    if (toggle && held && !this.down) this.on = !this.on;
    this.down = held;
    return toggle ? this.on : held;
  }
}
