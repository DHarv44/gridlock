// Low-poly room props. Geometry is shared across rooms, including build-mode previews.
import * as THREE from 'three';

const cube = new THREE.BoxGeometry();
const drum = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
const leaf = new THREE.OctahedronGeometry(0.5);
type Paint = (color: string, lit?: boolean) => THREE.Material;
function parts(group: THREE.Object3D, paint: Paint) {
  return (x: number, y: number, z: number, w: number, h: number, d: number, color: string,
    geo: THREE.BufferGeometry = cube, lit = false) => {
    const mesh = new THREE.Mesh(geo, paint(color, lit));
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    mesh.castShadow = !lit;
    group.add(mesh);
    return mesh;
  };
}
const steel = '#59707c', dark = '#27313b', mint = '#48b9a0', gold = '#efaa41';

export function fixture(group: THREE.Group, model: string, paint: Paint) {
  const add = parts(group, paint);
  switch (model) {
    case 'fabric_pot':
      add(0,.16,0,.43,.32,.43,dark,drum);
      add(0,.295,0,.45,.055,.45,mint,drum);
      add(0,.324,0,.39,.02,.39,'#503527',drum);
      for (const x of [-.22,.22]) add(x,.24,0,.04,.1,.13,steel);
      break;
    case 'grow_panel':
      add(0,.6,-.2,.025,1.2,.025,steel);
      add(0,1.18,0,.44,.06,.46,dark);
      for (const x of [-.14,0,.14]) add(x,1.14,0,.1,.024,.4,'#ffdbec',cube,true);
      break;
    case 'air_filter':
      add(0,.38,0,.4,.76,.4,steel,drum);
      for (let n = 0; n < 6; n++) add(0,.42+n*.06,0,.42,.023,.42,dark,drum);
      add(0,.77,0,.34,.04,.34,dark,drum);
      add(0,.3,.2,.12,.04,.03,mint);
      break;
    case 'dry_rack':
      for (const z of [-.42,.42]) {
        add(0,.04,z,.44,.08,.08,dark);
        add(0,.74,z,.04,1.4,.04,steel);
      }
      add(0,1.42,0,.05,.06,.91,gold);
      add(0,.16,0,.42,.04,.88,steel);
      break;
    case 'mix_bench':
    case 'trim_table': {
      const mix = model === 'mix_bench';
      for (const x of [-.4,.4]) for (const z of [-.17,.17]) add(x,.36,z,.06,.72,.06,dark);
      add(0,.73,0,.95,.1,.46,mix ? mint : '#b77b48');
      add(0,.22,0,.88,.04,.4,steel);
      if (mix) [gold,'#9862b2',mint].forEach((color,i) => {
        add(i*.2-.2,.89,-.1,.13,.22,.13,color,drum);
        add(i*.2-.2,1,-.1,.095,.04,.095,dark,drum);
      });
      break;
    }
    default: return false;
  }
  return true;
}

export function crop(group: THREE.Object3D, model: string, stage: number, wilt: boolean, paint: Paint) {
  const add = parts(group,paint);
  if (stage === 6) {
    for (const x of [-.25,0,.25]) {
      add(x,.89,0,.17,.22,.09,'#ebddba');
      add(x,.96,0,.18,.026,.1,mint);
      add(x,.87,0,.08,.07,.1,dark);
    }
  } else if (stage === 5) {
    const rack = model === 'dry_rack';
    for (const z of [-.28,0,.28]) {
      if (rack) add(0,1.27,z,.02,.27,.02,'#dbb17e');
      add(0,rack ? 1.05 : .42,rack ? z : z*.4,.26,rack ? .46 : .2,.24,'#879944',leaf);
    }
  } else {
    const height = .08 + stage*.14;
    const tip = .33 + height;
    add(0,.33+height/2,0,.024,height,.024,'#5a802f');
    for (let i = 0; i < 2+stage*3; i++) {
      const a = i*2.4, y = tip-i*.039;
      const size = .1 + Math.min(3,i)*.046;
      const color = wilt ? '#b28c3c' : ['#669936','#8cbd46','#3c783b'][i%3];
      const part = add(Math.cos(a)*size*.43,y+(wilt ? -.04 : .025),Math.sin(a)*size*.43,
        size,.063,size*.46,color,leaf);
      part.rotation.set(0,-a,wilt ? -.55 : .4,'YXZ');
      if (stage >= 3 && i%3 === 0) add(Math.cos(a)*.065,y+.07,Math.sin(a)*.065,.09,.14,.09,stage === 4 ? gold : '#d9dda7',leaf);
    }
  }
}
