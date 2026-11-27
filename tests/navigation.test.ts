import test from 'node:test';
import assert from 'node:assert/strict';
import { findRoute, slide, walkable } from '../src/home/navigation.ts';

test('the player routes around furniture and through an open doorway',()=>{
  const walls=[{x:0,z:-1.3,w:.14,d:3.4},{x:0,z:2.4,w:.14,d:1.6},{x:2.1,z:.1,w:.74,d:1.04}];
  const start={x:-1.4,z:-.1}, target={x:3.15,z:-1.15};
  const route=findRoute(start,target,walls);
  assert(route.length>1);
  assert(Math.hypot(route.at(-1)!.x-target.x,route.at(-1)!.z-target.z)<.05);
  let from=start;
  for(const to of route) {
    for(let i=1;i<=60;i++) assert(walkable(from.x+(to.x-from.x)*i/60,from.z+(to.z-from.z)*i/60,walls));
    from=to;
  }
});

test('strafe slides alongside a wall, and walking stays inside the house',()=>{
  const wall={x:0,z:0,w:.2,d:5};
  assert.deepEqual(slide({x:-.5,z:0},.3,.24,[wall]),{x:-.5,z:.24});
  assert.equal(walkable(6,0,[]),false);
});
