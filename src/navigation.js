export function createNavigation(THREE, COVER) {
  const boxFor = ([x, z, width, depth, height]) => new THREE.Box3(
    new THREE.Vector3(x - width / 2, 0, z - depth / 2),
    new THREE.Vector3(x + width / 2, height, z + depth / 2),
  );
  let boxes = COVER.map(boxFor), solid = boxes, rear = 22, current;
  let boundary = [], floor = [];
  const clamp = THREE.MathUtils.clamp;
  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const graphs = new Map();

  function set(layout) {
    if (!layout || current === layout) return;
    current = layout;
    graphs.clear();
    rear = Number.isFinite(layout.rear) ? layout.rear : 22;
    solid = (layout.cover || COVER).map(boxFor);
    floor = layout.decks || [];
    // Partition the empty water around the deck union into rectangles. These
    // block bodies and navigation, while bullets and flying enemies stay free.
    boundary = (layout.gaps || []).map(boxFor);
    if (floor.length) {
      const xs = [...new Set([-18,18,...floor.flatMap(([x,z,w]) => [x-w/2,x+w/2])])].sort((a,b)=>a-b);
      const zs = [...new Set([-24,rear,...floor.flatMap(([x,z,w,d]) => [z-d/2,z+d/2])])].sort((a,b)=>a-b);
      let previous = new Map();
      for (let j=1;j<zs.length;j++) {
        const z=(zs[j-1]+zs[j])/2;
        const row = new Map();
        for (let i=1;i<xs.length;i++) {
          const x=(xs[i-1]+xs[i])/2;
          if (floor.some(([cx,cz,w,d]) => Math.abs(x-cx)<w/2 && Math.abs(z-cz)<d/2)) continue;
          const left=xs[i-1];
          while (i<xs.length-1 && !floor.some(([cx,cz,w,d]) =>
            Math.abs((xs[i]+xs[i+1])/2-cx)<w/2 && Math.abs(z-cz)<d/2)) i++;
          const right=xs[i], key=left+','+right;
          let box=previous.get(key);
          if (box) box.max.z=zs[j];
          else {
            box=boxFor([(left+right)/2,z,right-left,zs[j]-zs[j-1],0]);
            boundary.push(box);
          }
          row.set(key,box);
        }
        previous=row;
      }
    }
    boxes = solid.concat(boundary);
  }

  function obstacle(origin, unitDirection, limit) {
    ray.set(origin, unitDirection);
    let nearest = limit;
    if (unitDirection.y < 0 && origin.y >= 0) {
      nearest = Math.min(nearest, -origin.y / unitDirection.y);
    }
    for (const box of solid) {
      if (box.containsPoint(origin)) return 0;
      if (ray.intersectBox(box, hit)) nearest = Math.min(nearest, hit.distanceTo(origin));
    }
    return nearest;
  }

  function clear(a, b) {
    direction.subVectors(b, a);
    const distance = direction.length();
    return obstacle(a, direction.normalize(), distance) >= distance - 1e-6;
  }

  // Give low skimmers enough approach distance to clear the roof and the
  // forward edge of their own hull. Both the model and its core stay exposed.
  function flightHeight(p, cruise, radius, clearance=.7) {
    let height = cruise;
    for (const {min,max} of solid) {
      const dx = p.x - clamp(p.x,min.x,max.x);
      const dz = p.z - clamp(p.z,min.z,max.z);
      const gap = Math.max(0,Math.hypot(dx,dz) - radius - .35);
      if (gap >= 2) continue;
      const approach = 1 - THREE.MathUtils.smoothstep(gap,0,2);
      height = Math.max(height,THREE.MathUtils.lerp(cruise,max.y + clearance,approach));
    }
    return height;
  }

  // A circular body slides along faces and around the rounded contact arcs.
  function resolve(p, radius) {
    p.x = clamp(p.x, -17.65 + radius, 17.65 - radius);
    p.z = clamp(p.z, -23.55 + radius, rear - .45 - radius);
    for (const { min, max } of boxes) {
      const dx = p.x - clamp(p.x, min.x, max.x);
      const dz = p.z - clamp(p.z, min.z, max.z);
      const squared = dx * dx + dz * dz;
      if (squared >= radius * radius) continue;
      if (squared > 0) {
        const push = radius / Math.sqrt(squared) - 1;
        p.x += dx * push;
        p.z += dz * push;
      } else {
        // A spawn or a destination inside a box resolves to the nearest side.
        const side = Math.min(p.x - min.x, max.x - p.x, p.z - min.z, max.z - p.z);
        if (side === p.x - min.x) p.x = min.x - radius;
        else if (side === max.x - p.x) p.x = max.x + radius;
        else if (side === p.z - min.z) p.z = min.z - radius;
        else p.z = max.z + radius;
      }
    }
    return p;
  }

  function move(p, dx, dz, radius) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .22));
    for (let i = 0; i < steps; i++) {
      p.x += dx / steps;
      p.z += dz / steps;
      resolve(p, radius);
    }
    if (floor.length && !floor.some(([x,z,w,d]) =>
      Math.abs(p.x-x)<=w/2-radius && Math.abs(p.z-z)<=d/2-radius)) {
      const currentDeck=floor.find(([x,z,w,d])=>
        Math.abs(p.x-x)<w/2+radius && Math.abs(p.z-z)<d/2+radius);
      if (currentDeck) {
        const [x,z,w,d]=currentDeck;
        const dxEdge=w/2-radius-Math.abs(p.x-x);
        const dzEdge=d/2-radius-Math.abs(p.z-z);
        if (dxEdge<=dzEdge) p.x=x+Math.sign(p.x-x||1)*(w/2-radius);
        else p.z=z+Math.sign(p.z-z||1)*(d/2-radius);
      }
    }
    return p;
  }

  // Distance between a path segment and each box. Endpoint clearance is
  // guaranteed by resolve(). A blocking path either crosses the box itself
  // or passes within one body radius of one of its corners.
  function passable(a, b, radius) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const squared = dx * dx + dz * dz;
    if (squared < 1e-12) return true;
    const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x);
    const z0 = Math.min(a.z, b.z), z1 = Math.max(a.z, b.z);
    const r = radius - 1e-6;
    for (const { min, max } of boxes) {
      if (x1 <= min.x - r || x0 >= max.x + r || z1 <= min.z - r || z0 >= max.z + r) continue;
      const cross = (min.x + max.x - 2 * a.x) * dz - (min.z + max.z - 2 * a.z) * dx;
      const span = (max.x - min.x) * Math.abs(dz) + (max.z - min.z) * Math.abs(dx);
      if (x1 > min.x && x0 < max.x && z1 > min.z && z0 < max.z && Math.abs(cross) <= span) return false;
      for (const x of [min.x, max.x]) {
        for (const z of [min.z, max.z]) {
          const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / squared, 0, 1);
          const ox = x - a.x - dx * t;
          const oz = z - a.z - dz * t;
          if (ox * ox + oz * oz < r * r) return false;
        }
      }
    }
    return true;
  }

  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  function buildGraph(radius) {
    const nodes = [];
    const outer = radius + .035;
    const inner = outer * Math.tan(Math.PI / 8);
    for (const { min, max } of boxes) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const x = sx < 0 ? min.x : max.x;
          const z = sz < 0 ? min.z : max.z;
          nodes.push({ x: x + sx * outer, z: z + sz * inner });
          nodes.push({ x: x + sx * inner, z: z + sz * outer });
        }
      }
    }
    // The deck is static. Cache shortest distances between corners once per
    // body size and connect only the two moving endpoints at query time.
    const routes = nodes.map(a => nodes.map(b => passable(a, b, radius) ? distance(a, b) : Infinity));
    for (const k of routes.keys()) {
      for (const row of routes) {
        for (let j = 0; j < row.length; j++) {
          row[j] = Math.min(row[j], row[k] + routes[k][j]);
        }
      }
    }
    const finish = new Float64Array(nodes.length);
    const graph = { nodes, routes, finish };
    graphs.set(radius, graph);
    return graph;
  }

  function next(p, target, radius) {
    const start = resolve({ x: p.x, z: p.z }, radius);
    const goal = resolve({ x: target.x, z: target.z }, radius);
    if (passable(start, goal, radius)) return goal;
    const { nodes, routes, finish } = graphs.get(radius) || buildGraph(radius);
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      finish[i] = passable(node, goal, radius) ? distance(node, goal) : Infinity;
    }
    let best = Infinity;
    let point = goal;
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const first = distance(start, node);
      if (first < 1e-5 || !passable(start, node, radius)) continue;
      const row = routes[i];
      for (let j = 0; j < row.length; j++) {
        const total = first + row[j] + finish[j];
        if (total < best) {
          best = total;
          point = node;
        }
      }
    }
    return { x: point.x, z: point.z };
  }

  // Limit a rush to one unobstructed segment, including its rounded hull.
  function runout(p,dx,dz,length,radius) {
    const end={x:0,z:0};
    let lo=0, hi=length;
    for(let i=0;i<10;i++) {
      const span=i ? (lo+hi)*.5 : length;
      end.x=p.x+span*dx;
      end.z=p.z+span*dz;
      if(Math.abs(end.x)>17.65-radius || end.z < -23.55+radius || end.z > rear-.45-radius || !passable(p,end,radius)) hi=span;
      else if(!i) return span;
      else lo=span;
    }
    return lo;
  }
  return { set, move, next, obstacle, clear, flightHeight, runout, get rear() { return rear; } };
}
