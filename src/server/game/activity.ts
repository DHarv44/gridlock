// What someone's doing, in words, for the inspect panel (game/inspection.ts). The engine names its
// own verbs here: its tasks, the poses kept at a spot (dancing, sitting), what its behaviors do when
// kept at one, and what its systems post people to do (AiState.post.doing: dealing cards, a delivery).
// What a kind of person does at their spot is the pack's (PedArchetype.atPost: "Tending bar").
import type { Behaviour, PostPose } from '../../shared/packs/types';
import { towActivity } from './systems/towing';
import type { Ped, TaskName } from './entities';
import type { World } from './world';

const TASKS: Record<TaskName, string> = {
  wander: 'Walking', stand: 'Standing', guard: 'On guard', flee: 'Fleeing', attack: 'Fighting',
  arrest: 'Making an arrest', drive: 'Driving', pursue: 'In pursuit', respond: 'Responding to a call',
  revive: 'Treating a patient', extinguish: 'Fighting a fire', return: 'Returning to a vehicle',
  cower: 'Taking cover', surrender: 'Surrendering', chat: 'Talking', treat: 'Lining up at a vendor', pee: 'Peeing on a wall', none: 'Idle',
};

/** Passing the time at a spot, posed. */
const POSES: Record<PostPose, string> = {
  dance: 'Dancing on stage', pole: 'Dancing on the pole', lap: 'Giving a lap dance', sit: 'Sitting', lie: 'Lying down',
};

/** On the way to a dancing spot. */
const GOING: Partial<Record<PostPose, string>> = {
  dance: 'Heading for the stage', pole: 'Heading for the pole', lap: 'Going over to a customer',
};

/** Kept at a spot with nothing more said about it: what each behavior does there. */
const AT_POST: Record<Behaviour, string> = {
  civilian: 'Standing', gang: 'Hanging out', police: 'On duty', military: 'Standing guard', medic: 'On standby',
  firefighter: 'On standby', dealer: 'Waiting for customers', streetwalker: 'Waiting for customers', guard: 'On guard',
  player: 'Standing', vagrant: 'Loitering', rover: 'Waiting',
};

type Post = NonNullable<NonNullable<Ped['ai']>['post']>;

/** Someone kept at a spot: what they're there to do (on the way to it too, if a system said), on
 *  their way to it, or what they do there. */
function atPost(p: Ped, post: Post): string {
  if (post.doing) return post.doing;
  if (Math.hypot(p.body.x - post.x, p.body.y - post.y) > (post.pose ? 0.6 : 1.5)) {
    if (post.pose && GOING[post.pose]) return GOING[post.pose]!;
    return p.duty || p.resident?.job ? 'On the way to work' : TASKS.wander;
  }
  if (p.duty === 'desk') return 'Staffing the front desk';
  // A dancer's moves say what she's doing; sitting, what they're sat there for if the pack says.
  if (post.pose && post.pose !== 'sit') return POSES[post.pose];
  return p.spec.atPost ?? (post.pose ? POSES[post.pose] : AT_POST[p.spec.behaviour]);
}

export function activity(w: World, p: Ped): string {
  if (p.dead) return 'Deceased';
  if (p.down > 0) return 'Down';
  const v = w.vehicles.get(p.vehicle);
  if (v && p.seat > 0) return 'Riding as a passenger';
  if (v?.recoveryDriver === p.id) return towActivity(w, v);
  if (p.duty && p.ai?.task === 'drive' && v?.serviceGoal) return v.serviceGoal.returning ? 'Returning to station' : 'Patrolling precinct beat';
  const post = p.ai?.post;
  if (!v && post && (p.ai!.task === 'stand' || p.ai!.task === 'guard')) return atPost(p, post);
  if (p.sitAt) return POSES.sit;
  if (p.ai && p.ai.task !== 'wander' && p.ai.task !== 'drive') return TASKS[p.ai.task];
  if (v?.feeder && v.feeder.dwell > 0) return 'At a bus stop';
  if (v?.departureBay !== undefined) return 'Pulling out of a parking space';
  if (v?.parkingTarget) return 'Parking';
  if (v) {
    const drive = p.ai?.drive;
    if (drive?.stoppedSince !== undefined && Math.hypot(v.body.vx, v.body.vy) < 0.5) {
      if (drive.why === 'light') return 'Waiting at a traffic light';
      if (drive.why === 'ped') return 'Waiting for a pedestrian';
      return 'Waiting in traffic';
    }
    return 'Driving';
  }
  if (p.collectingVin) return p.commute?.urgentPickup ? 'Collecting a vehicle from the heavy recovery yard' : 'Collecting a vehicle';
  if (p.resident?.job?.role === 'clerk') {
    if (p.arrivedAt === p.resident.job.lot) return 'Waiting for shift';
    if (p.arrivedAt !== undefined) return 'At home';
    if (p.commute && p.commute.lot !== p.resident.job.lot) return 'Walking home';
  }
  if (p.arrivedAt !== undefined) return p.arrivedAt === p.resident?.job?.lot ? 'At work' : 'At destination';
  if (p.railTrip || p.busTrip) return p.railTrip ? 'Taking the train' : 'Taking the bus';
  if (p.commute) return p.commute.lot === p.resident?.job?.lot ? 'Walking to work' : 'Walking to destination';
  return p.ai ? TASKS[p.ai.task] : 'Idle';
}
