import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { BouquetRecipe, FlowerSpec } from "../recipe/schema";
import { mulberry32 } from "./prng";

const V = T.Vector3;
const tau = 2 * Math.PI;
const up = new V(0, 1, 0);
const polar = (a: number, r: number, y: number) => new V(Math.sin(a) * r, y, Math.cos(a) * r);
const paint = (color: string) => new T.MeshStandardMaterial({ color, side: T.DoubleSide });
const tube = (points: T.Vector3[], radius: number, segments = 10) =>
  new T.TubeGeometry(new T.CatmullRomCurve3(points), segments, radius, 5);

function petal({ petals: p, colors, base }: FlowerSpec) {
  const shape = new T.Shape();
  const heart = p.shape === "heart";
  const pointed = p.shape === "pointed" || p.shape === "spiky";
  shape.moveTo(0, 0);
  for (let i = 1; i < 24; i++) {
    const a = (i * tau) / 24;
    let t = (1 - Math.cos(a)) / 2;
    let x = Math.sin(a) * (0.46 + 0.56 * t);
    if (pointed) x *= 1 - t * (p.shape === "spiky" ? 0.95 : 0.65);
    if (heart) t -= 0.18 * Math.pow(t, 32);
    if (p.shape === "ruffled") t += 0.055 * t * Math.cos(9 * a);
    shape.lineTo(-x, t);
  }
  const g = new T.ShapeGeometry(shape);
  // Bridge opposite sides so the curl follows the petal instead of long fan diagonals.
  const indices = [0, 1, 23];
  for (let j = 1; j < 11; j++) indices.push(j, j + 1, 24 - j, 24 - j, j + 1, 23 - j);
  indices.push(11, 12, 13);
  g.setIndex(indices);
  const pos = g.attributes.position;
  const gradient: number[] = [];
  const tip = new T.Color(colors.tip);
  const cup = {
    rose: 0.48,
    tulip: 0.55,
    daisy: 0.06,
    lily: 0.13,
    peony: 0.38,
    star: 0.04,
    bell: 0.62,
    orb: 0.8,
  }[base];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      t = pos.getY(i);
    const z = p.length * t;
    pos.setXYZ(
      i,
      x * p.width * 0.5,
      (p.curl * 0.56 + cup) * z * t + 0.085 * x * x + 0.014 * Math.sin(x * 5) * t,
      z + 0.035,
    );
    gradient.push(...new T.Color(colors.base).lerp(tip, Math.min(1, t)).toArray());
  }
  g.setAttribute("color", new T.Float32BufferAttribute(gradient, 3));
  g.computeVertexNormals();
  return g;
}

function heads(group: T.Group, spec: FlowerSpec, transforms: T.Matrix4[]) {
  const { petals: p, center, colors, glow } = spec;
  const material = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    emissive: colors.tip,
    emissiveIntensity: glow > 0.3 ? glow * 0.32 : 0,
  });
  const petals = new T.InstancedMesh(petal(spec), material, transforms.length * p.layers * p.count);
  const local = new T.Object3D();
  let index = 0;
  for (const head of transforms) {
    for (let layer = 0; layer < p.layers; layer++) {
      for (let i = 0; i < p.count; i++) {
        local.rotation.set(
          -1.22 * (1 - p.openness) - 0.21 * layer,
          (i * tau) / p.count + layer * p.twist,
          0.18,
          "YXZ",
        );
        local.scale.setScalar(0.85 ** layer);
        local.position.y = 0.028 * layer;
        local.updateMatrix();
        petals.setMatrixAt(index++, new T.Matrix4().multiplyMatrices(head, local.matrix));
      }
    }
  }
  group.add(petals);
  if (center.kind === "none" || !center.size) return;
  const r = 0.05 + 0.21 * center.size;
  const mat = paint(colors.center);
  const pearl = center.kind === "pearl";
  if (pearl) mat.roughness = 0.13;
  const core = pearl ? new T.SphereGeometry(r, 12, 8) : new T.CylinderGeometry(r, r, 0.09, 14);
  const pieces = [core.translate(0, 0.09, 0).toNonIndexed()];
  const stamens = center.kind === "stamens";
  if (!pearl) {
    for (let i = 0; i < 16; i++) {
      const end = polar(
        i * 2.4,
        r * Math.sqrt(i / 16),
        stamens ? 0.21 + 0.09 * Math.sin(i * 4) ** 2 : 0.14,
      );
      if (stamens)
        pieces.push(
          new T.CylinderGeometry(0.009, 0.009, end.y, 4, 1, true)
            .translate(end.x, end.y / 2, end.z)
            .toNonIndexed(),
        );
      pieces.push(new T.OctahedronGeometry(r * 0.24).translate(end.x, end.y, end.z));
    }
  }
  const centers = new T.InstancedMesh(mergeGeometries(pieces), mat, transforms.length);
  transforms.forEach((m, i) => centers.setMatrixAt(i, m));
  group.add(centers);
}

export function buildBouquet(recipe: BouquetRecipe, photo?: T.Texture) {
  const root = new T.Group();
  const rand = mulberry32(recipe.seed);
  const { flowers, foliage, wrap, extras } = recipe;
  const all = flowers
    .flatMap((f) => Array<FlowerSpec>(f.count).fill(f))
    .sort((a, b) => b.stemHeight - a.stemHeight);
  const batches = new Map<FlowerSpec, T.Matrix4[]>();
  const stems: T.BufferGeometry[] = [];
  const leaves: T.Matrix4[] = [];
  function leaf(at: T.Vector3, dir: T.Vector3, width: number) {
    leaves.push(
      new T.Matrix4().compose(
        at.clone().addScaledVector(dir, 0.5),
        new T.Quaternion().setFromUnitVectors(up, dir.clone().normalize()),
        new V(width, dir.length() / 2, 0.046),
      ),
    );
  }
  const tie = new V(0, -0.87, 0);
  all.forEach((spec, i) => {
    const a = i * 2.39996 + 0.18 * rand();
    const d = Math.sqrt(i / all.length);
    const pos = polar(
      a,
      d * 0.415 * Math.sqrt(all.length),
      1.72 - d * d * 0.92 + 0.35 * (spec.stemHeight - 1),
    );
    const mid = pos.clone().multiplyScalar(0.56);
    stems.push(tube([pos.clone().multiplyScalar(-0.14).setY(-1.76), tie, mid, pos], 0.032));
    leaf(mid, polar(a + 0.48, 0.51, 0.36), 0.16);
    const normal = polar(a, d * 1.1, 1.05 - 0.65 * d).add(new V(0, 0, 0.5));
    const q = new T.Quaternion()
      .setFromUnitVectors(up, normal.normalize())
      .multiply(new T.Quaternion().setFromAxisAngle(up, rand() * tau));
    const scale =
      (0.48 + 0.18 * spec.petals.length + 0.06 * rand()) * Math.min(1.1, 0.77 / spec.petals.length);
    if (!batches.has(spec)) batches.set(spec, []);
    batches.get(spec)!.push(new T.Matrix4().compose(pos, q, new V(scale, scale, scale)));
  });
  batches.forEach((matrices, spec) => heads(root, spec, matrices));
  if (foliage.kind !== "none")
    for (let i = 0; i < foliage.count; i++) {
      const a = (i * tau) / foliage.count + 0.28;
      const tip = polar(
        a,
        Math.min(1.85, 0.49 * Math.sqrt(all.length) + 0.28) + rand() * 0.18,
        0.66 - 0.47 * Math.cos(a) + rand() * 0.72,
      );
      const middle = tip.clone().multiplyScalar(0.45).setY(0.28);
      stems.push(tube([tie, middle, tip], 0.019));
      const fern = foliage.kind === "fern";
      if (foliage.kind === "grass") leaf(middle, tip.clone().sub(middle), 0.065);
      else
        for (let j = 0; j < (fern ? 10 : 6); j++) {
          const at = middle.clone().lerp(tip, 0.37 + (0.63 * j) / (fern ? 10 : 6));
          leaf(at, polar(a + (j % 2 ? 0.83 : -0.83), 0.38, 0.26), fern ? 0.085 : 0.145);
        }
    }
  root.add(new T.Mesh(mergeGeometries(stems), paint("#386640")));
  const greens = new T.InstancedMesh(new T.SphereGeometry(1, 7, 5), paint(foliage.color), leaves.length);
  leaves.forEach((m, i) => greens.setMatrixAt(i, m));
  root.add(greens);
  if (wrap.style !== "ribbon") {
    const paper = new T.LatheGeometry(
      [
        [0.4, -1.81],
        [0.185, -0.88],
        [0.96, 0.02],
        [1.27, 0.42],
      ].map(([x, y]) => new T.Vector2(x, y)),
      64,
    );
    const pos = paper.attributes.position;
    if (wrap.style === "paper")
      for (let i = 0; i < pos.count; i++) {
        const a = Math.atan2(pos.getX(i), pos.getZ(i));
        const fold = 1 + 0.055 * Math.cos(a * 16);
        pos.setXYZ(
          i,
          pos.getX(i) * fold,
          pos.getY(i) + (i % 4 === 3 ? 0.23 * Math.cos(5 * a) - 0.18 * Math.cos(a) : 0),
          pos.getZ(i) * fold,
        );
      }
    paper.computeVertexNormals();
    root.add(new T.Mesh(paper, paint(wrap.color)));
  }
  const ribbon = paint(wrap.ribbon);
  const bow = new T.Group();
  bow.position.copy(tie);
  bow.add(new T.Mesh(new T.CylinderGeometry(0.28, 0.235, 0.19, 24), ribbon));
  for (const s of [-1, 1]) {
    const loop = [
      [0, 0, 0.27],
      [0.56, 0.27, 0.3],
      [0.68, 0.03, 0.29],
      [0.44, -0.1, 0.28],
      [0, 0, 0.27],
    ];
    const tail = [
      [0, 0, 0.28],
      [0.26, -0.23, 0.35],
      [0.35, -0.56, 0.29],
      [0.58, -0.76, 0.36],
    ];
    for (const path of [loop, tail]) {
      const strip = tube(
        path.map(([x, y, z]) => new V(s * x, y, z * 3)),
        0.079,
        24,
      );
      strip.scale(1, 1, 1 / 3);
      bow.add(new T.Mesh(strip, ribbon));
    }
  }
  bow.add(new T.Mesh(new T.SphereGeometry(0.135, 12, 8).translate(0, 0, 0.31), ribbon));
  root.add(bow);
  if (photo) {
    const tag = new T.Mesh(new T.PlaneGeometry(0.68, 0.797), new T.MeshStandardMaterial({ map: photo }));
    tag.position.set(0.32, -1.31, 0.52);
    tag.rotation.z = 0.17;
    root.add(
      tag,
      new T.Mesh(
        tube([new V(0, -0.87, 0.39), new V(0.19, -1, 0.56), new V(0.26, -0.97, 0.56)], 0.014),
        paint("#bc984c"),
      ),
    );
  }
  if (extras.sparkles) {
    const points = Array.from({ length: 42 }, () =>
      polar(rand() * tau, 1.65 + rand() * 0.6, rand() * 3 - 0.48),
    );
    root.add(
      new T.Points(
        new T.BufferGeometry().setFromPoints(points),
        new T.PointsMaterial({ color: "#fff7ba", size: 0.045 }),
      ),
    );
  }
  for (let i = 0; i < extras.butterflies; i++) {
    const bug = new T.Group();
    bug.position.copy(polar(i * 2.4 + 1, 1.78, 1.8 + rand() * 0.28));
    bug.rotation.z = i % 2 ? 0.48 : -0.42;
    for (const s of [-1, 1]) {
      const plane = new T.PlaneGeometry(0.2, 0.34, 1, 8);
      const outline = [0.16, 0.21, 0.19, 0.11, 0.14, 0.15, 0.13, 0.08, 0.02];
      for (let row = 0; row < outline.length; row++) {
        plane.attributes.position.setX(2 * row, 0);
        plane.attributes.position.setX(2 * row + 1, s * outline[row]);
      }
      const wing = new T.Mesh(plane, paint(recipe.palette[i]));
      wing.rotation.z = -s * 0.42;
      wing.userData.side = s;
      bug.add(wing);
    }
    root.add(bug);
  }
  return root;
}
