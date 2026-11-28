import RAPIER from '@dimforge/rapier3d-compat';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { sampleTrack, trackEdges } from './geometry';
import type { Bank, HardwareContact, TableGeometry } from './geometry';
import type { ContactMaterial, ShotEvent, TableImpact, Vec } from './types';
let initialization: Promise<void> | undefined;
export const initializePhysics = () => initialization ??= RAPIER.init();
export { sampleTrack };
export type Ball = { body: RAPIER.RigidBody; collider: RAPIER.Collider; last: Map<string, number>; gates: Map<string, number>; launch?: { leftShooter: boolean; settledFor: number } };
type Gate = TableGeometry['gates'][number];
type Tag = { kind: ShotEvent['kind'] | 'wall' | 'flipper' | 'gate' | 'bank'; id: string; targetId?:string; material?: ContactMaterial; pos?: Vec; kick?: number; kickDirection?: Vec; gate?: Gate; bank?: Bank };
type Control = { time: number; side: 'left' | 'right'; pressed: boolean };
const FLIPPER_SLOTS = { left: 0, right: 1 } as const;
const FLIPPER_SIDES = ['left', 'right'] as const;

// Geometry and collision surfaces are shared with TableScene; story rules stay in story.ts.
export class PinballPhysics {
  world: RAPIER.World; queue: RAPIER.EventQueue;
  balls: Ball[] = [];
  // Rendering adapter slots remain [left, right], regardless of source data order.
  flippers: RAPIER.RigidBody[] = []; joints: RAPIER.RevoluteImpulseJoint[] = [];
  shooterGateBody: RAPIER.RigidBody;
  tags = new Map<number, Tag>(); time = 0; accumulator = 0; enabled = true; left = false; right = false;
  private controls: Control[] = []; private disposed = false;
  private pendingSolidContacts = new Map<string, {ball:Ball;otherHandle:number;tag:Tag}>();
  onShot: (event: ShotEvent) => void = () => {};
  onDrain: (remaining: number) => void = () => {};
  onShooterReturn: (ball: Ball) => void = () => {};
  onContact: (strength: number, material: string) => void = () => {};
  onImpact: (event: TableImpact) => void = () => {};

  constructor(public layout: TableGeometry) {
    const flipperAnchors = new Map(layout.flippers.map(pos => [pos.id, pos]));
    if (layout.flippers.length !== 2 || !FLIPPER_SIDES.every(side => flipperAnchors.has(side))) {
      throw new Error('Table requires one left and one right flipper');
    }
    if (new Set(layout.bumpers.map(pos => pos.id)).size !== layout.bumpers.length) throw new Error('Bumper IDs must be unique');
    const t = layout.dimensions;
    this.world = new RAPIER.World({ x: 0, y: -9.81 * Math.cos(t.angle * Math.PI / 180), z: 9.81 * Math.sin(t.angle * Math.PI / 180) });
    this.world.timestep = t.step; this.world.integrationParameters.maxCcdSubsteps = 8;
    this.world.integrationParameters.numSolverIterations = 16;
    this.world.integrationParameters.normalizedAllowedLinearError = .0001;
    this.world.integrationParameters.normalizedPredictionDistance = .001;
    this.queue = new RAPIER.EventQueue(true);
    const ground = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    for (const surface of layout.surfaces) {
      const h = surface.halfExtents, p = surface.pos;
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(h.x, h.y, h.z).setTranslation(p.x, p.y, p.z)
        .setFriction(surface.friction).setRestitution(surface.restitution), ground);
    }
    for (const path of layout.rails) for (let i = 1; i < path.length; i++) {
      const c = path.physical;
      this.rail(path[i - 1], path[i], .003, .027, { kind:'wall',id:path.id,material:c?.material??'metal' },c?.restitution??.42,c?.friction??.10);
    }
    this.rail(...layout.shooter.stop, .004, .025,{kind:'wall',id:'plunger-stop',material:'metal'});
    for (const path of layout.slings) for (let i = 1; i < path.length; i++) {
      // Old geometry snapshots have no active-face metadata; live geometry
      // describes passive and coil-driven faces explicitly.
      const c = path.activeEdges?.includes(i-1) ? path.activeContact : path.physical;
      const response:HardwareContact = c ?? { material:'rubber',restitution:.78,friction:.10,kick:.058 };
      const id = path.activeEdges && !path.activeEdges.includes(i-1) ? `${path.id}:passive:${i-1}` : path.id;
      this.rail(path[i - 1], path[i], .004, .020, { kind: 'wall', id, material: response.material, pos: path[1], kick: response.kick, kickDirection:response.kickDirection },response.restitution,response.friction);
    }
    layout.bumpers.forEach(pos => {
      const height = layout.bumperShape.height,response:HardwareContact = pos.physical??{material:'bumper',restitution:.82,friction:.5,kick:.080};
      const c = this.world.createCollider(RAPIER.ColliderDesc.cylinder(height / 2, layout.bumperShape.radius)
        .setTranslation(pos.x, pos.y + height / 2, pos.z).setRestitution(response.restitution).setFriction(response.friction).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS));
      this.tags.set(c.handle, { kind: 'bumper', id: pos.id, material:response.material, pos, kick: response.kick, kickDirection:response.kickDirection });
    });
    for (const bank of layout.banks) {
      const c = this.world.createCollider(RAPIER.ColliderDesc.cuboid(bank.width / 2, bank.height / 2, bank.depth / 2)
        .setTranslation(bank.center.x, bank.center.y + bank.height / 2, bank.center.z).setRotation(this.yaw(bank.yaw))
        .setRestitution(.66).setFriction(.10).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS));
      this.tags.set(c.handle, { kind: 'bank', id: bank.id, material:'target', bank });
    }
    const solidTargets = new Set(layout.solids.flatMap(s => s.targetId ? [s.targetId] : []));
    for (const target of layout.targets) {
      if (target.boardId || solidTargets.has(target.id)) continue;
      const response:HardwareContact=target.physical??{material:'target',restitution:.66,friction:.10};
      const c = this.world.createCollider(RAPIER.ColliderDesc.cuboid(target.width / 2, target.height, .004)
        .setTranslation(target.pos.x, target.pos.y + target.height, target.pos.z).setRotation(this.yaw(target.yaw))
        .setRestitution(response.restitution).setFriction(response.friction).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS));
      this.tags.set(c.handle, { kind: target.kind, id: target.id, material:response.material, pos: target.pos, kick: response.kick, kickDirection:response.kickDirection });
    }
    for (const solid of layout.solids) {
      const target = solid.targetId ? layout.targets.find(t => t.id === solid.targetId) : undefined;
      const response:HardwareContact=solid.physical??target?.physical??{material:target?'target':'metal',restitution:.5,friction:.12};
      const c = this.world.createCollider(RAPIER.ColliderDesc.cylinder(solid.height / 2, solid.radius)
        .setTranslation(solid.pos.x, solid.pos.y + solid.height / 2, solid.pos.z).setFriction(response.friction).setRestitution(response.restitution)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS));
      this.tags.set(c.handle, { kind: target?.kind ?? 'wall', id: solid.id, material:response.material, pos: solid.pos, kick: response.kick, kickDirection:response.kickDirection });
      if(target)this.tags.get(c.handle)!.targetId=target.id;
    }
    for (const beam of layout.supportBeams) {
      const d = new Vector3(beam.b.x - beam.a.x, beam.b.y - beam.a.y, beam.b.z - beam.a.z);
      const c = this.world.createCollider(RAPIER.ColliderDesc.capsule(d.length() / 2, beam.radius)
        .setTranslation((beam.a.x + beam.b.x) / 2, (beam.a.y + beam.b.y) / 2, (beam.a.z + beam.b.z) / 2)
        .setRotation(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()))
        .setRestitution(.42).setFriction(.10).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS));
      this.tags.set(c.handle, { kind: 'wall', id: beam.id, material:'metal' });
    }
    for (const track of layout.tracks) {
      const edges = trackEdges(track), vertices: number[] = [], indices: number[] = [];
      const material = track.physical ?? { friction: .06, restitution: .02, wallFriction: .04, wallRestitution: .08 };
      // One continuous ribbon avoids cuboid seams across the rolling surface.
      edges.forEach((edge, i) => {
        vertices.push(edge.left.x, edge.left.y, edge.left.z, edge.right.x, edge.right.y, edge.right.z);
        if (!i) return;
        const k = i * 2; indices.push(k - 2, k, k - 1, k, k + 1, k - 1);
        const previous = edges[i - 1], wallHeight = track.wallHeight ?? .028;
        for (const side of ['left', 'right'] as const) {
          const a = previous[side], b = edge[side];
          this.rail({ x: a.x, y: a.y + wallHeight / 2, z: a.z }, { x: b.x, y: b.y + wallHeight / 2, z: b.z }, (track.thickness ?? .002) / 2, wallHeight / 2, {kind:'wall',id:track.id+':wall',material:'plastic'}, material.wallRestitution, material.wallFriction);
        }
      });
      this.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(vertices), new Uint32Array(indices), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES)
        .setFriction(material.friction).setRestitution(material.restitution));
    }
    for (const gate of layout.gates) {
      const c = this.world.createCollider(RAPIER.ColliderDesc.cuboid(gate.radius, gate.height, .006)
        .setTranslation(gate.pos.x, gate.pos.y, gate.pos.z).setRotation(this.yaw(Math.atan2(gate.direction.x, gate.direction.z)))
        .setSensor(true).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS));
      this.tags.set(c.handle, { kind: 'gate', id: gate.id, gate });
    }
    const gate = layout.shooter.gate;
    const gateAnchor = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed()
      .setTranslation(gate.pos.x, gate.pos.y, gate.pos.z).setRotation(this.yaw(gate.yaw)));
    this.shooterGateBody = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(gate.pos.x, gate.pos.y, gate.pos.z).setRotation(this.yaw(gate.yaw)).setCanSleep(false).setAngularDamping(.8));
    const gateCollider = this.world.createCollider(RAPIER.ColliderDesc.cuboid(gate.width / 2, gate.height / 2, gate.thickness / 2)
      .setTranslation(0, -gate.height / 2, 0).setDensity(gate.density).setRestitution(.12).setFriction(.08)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), this.shooterGateBody);
    const gateJoint = this.world.createImpulseJoint(RAPIER.JointData.revolute({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }), gateAnchor, this.shooterGateBody, true) as RAPIER.RevoluteImpulseJoint;
    gateJoint.setLimits(0, gate.openAngle); gateJoint.setContactsEnabled(false); gateJoint.configureMotorModel(RAPIER.MotorModel.AccelerationBased);
    gateJoint.configureMotorPosition(0, gate.stiffness, gate.damping);
    this.tags.set(gateCollider.handle, { kind: 'wall', id: 'shooter-gate',material:'metal' });
    const f = layout.flipperShape;
    for (const side of FLIPPER_SIDES) {
      const pos = flipperAnchors.get(side)!, i = FLIPPER_SLOTS[side];
      const direction = side === 'left' ? 1 : -1, arm = (layout.flipperLength - f.radius * 2) / 2;
      // Ball-only CCD: enabling CCD on both moving bodies missed the 12 m/s regression.
      const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setCcdEnabled(false).setCanSleep(false));
      const c = this.world.createCollider(RAPIER.ColliderDesc.capsule(arm, f.radius)
        .setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }).setTranslation(direction * arm, 0, 0)
        .setDensity(f.density).setRestitution(f.restitution).setFriction(f.friction).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body);
      const joint = this.world.createImpulseJoint(RAPIER.JointData.revolute(pos, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }), ground, body, true) as RAPIER.RevoluteImpulseJoint;
      joint.setLimits(...f.limits[i]); joint.setContactsEnabled(false);
      // A coil delivers torque under ball load. AccelerationBased scaled the
      // drive by the light bat's inertia and stalled against the steel ball.
      joint.configureMotorModel(RAPIER.MotorModel.ForceBased); joint.setMotorMaxForce(f.motorTorque);
      joint.configureMotorPosition(f.restAngles[i], f.motorStiffness, f.motorDamping);
      this.flippers[i] = body; this.joints[i] = joint; this.tags.set(c.handle, { kind: 'flipper', id: `flipper-${side}`,material:'flipper' });
    }
    for (let i = 0; i < 80; i++) this.world.step();
  }

  private yaw(angle: number) { return { x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) }; }
  private rail(a: Vec, b: Vec, width: number, height: number, tag?: Tag, restitution = .42, friction = .10) {
    const d = new Vector3(b.x - a.x, b.y - a.y, b.z - a.z), forward = d.clone().normalize();
    // A stable horizontal right vector preserves wall height on sloping track segments.
    const right = new Vector3(forward.z, 0, -forward.x).normalize(), up = new Vector3().crossVectors(forward, right).normalize();
    const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, up, forward));
    const c = this.world.createCollider(RAPIER.ColliderDesc.cuboid(width, height, d.length() / 2 + width * .3)
      .setTranslation((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2).setRotation(q)
      .setRestitution(restitution).setFriction(friction).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS));
    this.tags.set(c.handle, tag ?? { kind: 'wall', id: 'rail' }); return c;
  }
  addBall(pos: Vec = this.layout.spawn, velocity?: Vec): Ball {
    if (this.disposed) throw new Error('Physics world has been disposed');
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z)
      .setCcdEnabled(true).setLinearDamping(.025).setAngularDamping(.10).setCanSleep(false));
    const collider = this.world.createCollider(RAPIER.ColliderDesc.ball(this.layout.dimensions.ballRadius).setDensity(7800)
      .setFriction(.16).setRestitution(.55).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body);
    if (velocity) body.setLinvel(velocity, true);
    const ball = { body, collider, last: new Map<string, number>(), gates: new Map<string, number>() };
    this.balls.push(ball); return ball;
  }
  launchSpeed(power: number) {
    const curve=[...this.layout.shooter.speedCurve].sort((a,b)=>a.power-b.power),value=Math.max(.1,Math.min(1,Number.isFinite(power)?power:.1));
    const right=curve.find(p=>p.power>=value)??curve.at(-1)!,left=curve.filter(p=>p.power<=value).at(-1)??curve[0];
    return left.power===right.power?left.speed:left.speed+(right.speed-left.speed)*(value-left.power)/(right.power-left.power);
  }
  private fireBall(ball: Ball, power: number) {
    const { direction }=this.layout.shooter;
    ball.launch={leftShooter:false,settledFor:0};
    ball.body.setLinvel(new Vector3(direction.x,direction.y,direction.z).normalize().multiplyScalar(this.launchSpeed(power)),true);
    return ball;
  }
  launch(power: number) {
    const { bounds } = this.layout.shooter;
    let ball = this.balls.find(b => { const p = b.body.translation(); return p.x > bounds.minX && p.z > bounds.minZ; });
    if (!ball) ball = this.addBall();
    return this.fireBall(ball,power);
  }
  multiBall() {
    const count = Math.max(0, 3 - this.balls.length);
    for (let i = 0; i < count; i++) { const s = this.layout.multiballSpawns[i]; this.addBall(s.pos, s.velocity); }
  }
  clearBalls() { for (const b of this.balls) this.world.removeRigidBody(b.body); this.balls = []; this.pendingSolidContacts.clear(); }
  nudge(direction: number) { for (const b of this.balls) b.body.applyImpulse({ x: direction * .019, y: .004, z: direction === 0 ? -.027 : -.007 }, true); }
  setFlipper(side: 'left' | 'right', pressed: boolean, time = this.time + this.accumulator) {
    if (time <= this.time + 1e-10) this[side] = pressed;
    else { this.controls.push({ side, pressed, time }); this.controls.sort((a, b) => a.time - b.time); }
  }
  releaseControls() { this.controls = []; this.left = false; this.right = false; }
  step(dt: number) {
    if (this.disposed || !this.enabled) { this.accumulator = 0; return; }
    if (!Number.isFinite(dt)) return;
    this.accumulator += Math.min(Math.max(0, dt), .25);
    const step = this.layout.dimensions.step;
    while (this.accumulator + 1e-10 >= step) {
      this.accumulator -= step; this.tick();
      // A drain or completion callback may pause/reset the world in this same frame.
      if (!this.enabled || this.disposed) { this.accumulator = 0; break; }
    }
    if (this.accumulator < 0) this.accumulator = 0;
  }
  tick() {
    this.time += this.layout.dimensions.step;
    while (this.controls[0] && this.controls[0].time <= this.time + 1e-10) { const input = this.controls.shift()!; this[input.side] = input.pressed; }
    const f = this.layout.flipperShape;
    for (const side of FLIPPER_SIDES) {
      const i = FLIPPER_SLOTS[side];
      this.joints[i].configureMotorPosition(this[side] ? f.activeAngles[i] : f.restAngles[i], f.motorStiffness, f.motorDamping);
    }
    const incoming = new Map(this.balls.map(ball => [ball.body.handle, ball.body.linvel()]));
    const incomingPose = new Map(this.balls.map(ball => [ball.body.handle, {position:ball.body.translation(),rotation:ball.body.rotation()}]));
    const hardwareMotion = new Map([...this.flippers,this.shooterGateBody].map(body => [body.handle,{linear:body.linvel(),angular:body.angvel(),center:body.worldCom()}]));
    this.world.step(this.queue);
    const events: ShotEvent[] = [];
    const candidates = new Map(this.pendingSolidContacts), ended = new Set<string>();
    this.queue.drainCollisionEvents((h1, h2, started) => {
      const ball = this.balls.find(b => b.collider.handle === h1 || b.collider.handle === h2); if (!ball) return;
      const otherHandle=ball.collider.handle === h1 ? h2 : h1;
      const tag = this.tags.get(otherHandle); if (!tag) return;
      if (tag.kind === 'gate') {
        if (!started) return;
        // A bumper/wall impact in the same tick can reverse the outgoing velocity.
        const g = tag.gate!, velocity = incoming.get(ball.body.handle) ?? ball.body.linvel();
        const forward = velocity.x * g.direction.x + velocity.y * g.direction.y + velocity.z * g.direction.z > .05;
        if (!forward) { ball.gates.delete(g.route); return; }
        if (g.stage === 'entry') ball.gates.set(g.route, this.time);
        else {
          const sinceEntry = this.time - (ball.gates.get(g.route) ?? -Infinity);
          ball.gates.delete(g.route);
          if (sinceEntry > 0 && sinceEntry < 4) events.push({ kind: 'route', id: g.route, time: this.time });
        }
        return;
      }
      const key=`${ball.collider.handle}:${otherHandle}`;
      if (started) candidates.set(key,{ball,otherHandle,tag}); else ended.add(key);
    });
    for (const [key,{ball,otherHandle,tag}] of candidates) {
      if (!this.balls.includes(ball)) {this.pendingSolidContacts.delete(key);continue;}
      const other=this.world.getCollider(otherHandle);
      if (!other) {this.pendingSolidContacts.delete(key);continue;}
      let touching=false,predictiveImpulse=0;
      this.world.contactPair(ball.collider,other,manifold=>{
        for(let i=0;i<manifold.numContacts();i++){
          if(manifold.contactDist(i)<=0)touching=true;
          else predictiveImpulse=Math.max(predictiveImpulse,manifold.contactImpulse(i));
        }
      });
      if(!touching&&predictiveImpulse>=ball.body.mass()*.75&&!other.parent()){
        // A fast ball can be bounced by Rapier's CCD solver just before overlap.
        // Confirm its incoming swept sphere actually reaches this collider, and
        // reject glancing predictive pairs whose normal approach is too small.
        const pose=incomingPose.get(ball.body.handle),velocity=incoming.get(ball.body.handle);
        if(pose&&velocity){
          const hit=this.world.castShape(pose.position,pose.rotation,velocity,ball.collider.shape,0,this.layout.dimensions.step,true,
            undefined,undefined,undefined,undefined,collider=>collider.handle===otherHandle);
          if(hit&&hit.time_of_impact<=this.layout.dimensions.step){
            const approach=-(velocity.x*hit.normal1.x+velocity.y*hit.normal1.y+velocity.z*hit.normal1.z);
            const outgoing=ball.body.linvel(),rebound=outgoing.x*hit.normal1.x+outgoing.y*hit.normal1.y+outgoing.z*hit.normal1.z;
            touching=approach>=.7&&rebound>=.2;
          }
        }
      }
      if(!touching){
        if(ended.has(key))this.pendingSolidContacts.delete(key);
        else this.pendingSolidContacts.set(key,{ball,otherHandle,tag});
        continue;
      }
      // Rapier also starts predictive pairs inside its 1 mm prediction margin.
      // Keep those pairs pending until they touch or make a validated swept impact.
      this.pendingSolidContacts.delete(key);
      let id = tag.targetId ?? tag.id, kind = tag.kind;
      if (tag.bank) {
        const p = ball.body.translation(), bank = tag.bank;
        const x = (p.x - bank.center.x) * Math.cos(bank.yaw) - (p.z - bank.center.z) * Math.sin(bank.yaw);
        const zone = Math.min(bank.zones.length - 1, Math.max(0, Math.floor((x / bank.width + .5) * bank.zones.length)));
        const target = this.layout.targets.find(t => t.id === bank.zones[zone] && t.boardId === bank.id);
        id = target?.id ?? bank.id; kind = target?.kind ?? 'wall';
      }
      if (this.time - (ball.last.get(id) ?? -Infinity) < .22) continue;
      ball.last.set(id, this.time);
      const velocity = incoming.get(ball.body.handle) ?? ball.body.linvel(),material=tag.material??'metal';
      const motion=other.parent()?hardwareMotion.get(other.parent()!.handle):undefined;
      let position:Vec|undefined,strength=0;
      this.world.contactPair(ball.collider,other,(manifold,flipped)=>{
        const normal=manifold.normal();
        // These points come from Rapier's actual contact manifold. No synthetic
        // scene hit is emitted when a CCD event has no remaining manifold.
        let point=manifold.numSolverContacts()?manifold.solverContactPoint(0):null;
        if(!point&&manifold.numContacts()){
          const local=flipped?manifold.localContactPoint2(0):manifold.localContactPoint1(0);
          if(local){const q=ball.collider.rotation(),p=ball.collider.translation();point=new Vector3(local.x,local.y,local.z).applyQuaternion(new Quaternion(q.x,q.y,q.z,q.w)).add(new Vector3(p.x,p.y,p.z));}
        }
        if(!point)return;
        const relative=new Vector3(velocity.x,velocity.y,velocity.z);
        if(motion){const arm=new Vector3(point.x-motion.center.x,point.y-motion.center.y,point.z-motion.center.z),surface=new Vector3(motion.angular.x,motion.angular.y,motion.angular.z).cross(arm).add(new Vector3(motion.linear.x,motion.linear.y,motion.linear.z));relative.sub(surface);}
        const closing=Math.abs(relative.x*normal.x+relative.y*normal.y+relative.z*normal.z);
        if(!position||closing>strength){position={x:point.x,y:point.y,z:point.z};strength=closing;}
      });
      if(!position)strength=Math.hypot(velocity.x,velocity.y,velocity.z);
      this.onContact(strength,material);
      if(position)this.onImpact({id:tag.id,material,position,strength,time:this.time});
      if (tag.kick && tag.pos) {
        const p = ball.body.translation(),direction=tag.kickDirection?new Vector3(tag.kickDirection.x,tag.kickDirection.y,tag.kickDirection.z):new Vector3(p.x-tag.pos.x,0,p.z-tag.pos.z);
        if(!tag.kickDirection||direction.dot(new Vector3(velocity.x,velocity.y,velocity.z))<-.05)ball.body.applyImpulse(direction.normalize().multiplyScalar(tag.kick),true);
      }
      if (kind !== 'wall' && kind !== 'flipper' && kind !== 'bank' && kind !== 'gate') events.push({ kind, id, time: this.time });
    }
    for (const event of events) { if (this.disposed || !this.enabled) break; this.onShot(event); }
    if (this.disposed) return;
    const drain = this.layout.drain;
    const drained = this.balls.filter(b => { const p = b.body.translation(); return p.y < drain.minY || (p.z > drain.minZ && p.x < drain.maxX) || Math.abs(p.x) > drain.absoluteX; });
    for (const ball of drained) {
      if (!this.balls.includes(ball)) continue;
      for(const [key,candidate] of this.pendingSolidContacts)if(candidate.ball===ball)this.pendingSolidContacts.delete(key);
      this.world.removeRigidBody(ball.body); this.balls = this.balls.filter(b => b !== ball); this.onDrain(this.balls.length);
      if (this.disposed || !this.enabled) break;
    }
    if(this.disposed||!this.enabled)return;
    for(const ball of this.balls){
      const launch=ball.launch;if(!launch||launch.leftShooter)continue;
      const p=ball.body.translation(),v=ball.body.linvel(),s=this.layout.shooter,r=this.layout.dimensions.ballRadius;
      if(p.x<s.bounds.minX||p.z<s.gate.pos.z-r){launch.leftShooter=true;continue;}
      const atStop=p.z>s.stop[0].z-3*r&&p.x>s.bounds.minX&&Math.hypot(v.x,v.y,v.z)<s.returnSpeed;
      launch.settledFor=atStop?launch.settledFor+this.layout.dimensions.step:0;
      if(launch.settledFor>=s.returnSettleTime){ball.launch=undefined;this.onShooterReturn(ball);if(this.disposed||!this.enabled)break;}
    }
  }
  dispose() { if (this.disposed) return; this.clearBalls(); this.releaseControls(); this.disposed = true; this.queue.free(); this.world.free(); }
}
