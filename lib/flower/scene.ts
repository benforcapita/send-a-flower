import * as T from "three";
import { buildBouquet } from "./bouquet";
import type { BouquetRecipe } from "../recipe/schema";

export function studio(recipe: BouquetRecipe, texture?: T.Texture) {
  const scene = new T.Scene();
  const bouquet = buildBouquet(recipe, texture);
  const light = new T.DirectionalLight(0xfff5e7, 2.1);
  light.position.set(-3, 6, 4);
  const rim = new T.DirectionalLight(0xffddce, 1.3);
  rim.position.set(3, 3, -3);
  scene.add(bouquet, light, rim, new T.HemisphereLight(0xfffaff, 0xffdfcc, 1.68));
  const camera = new T.OrthographicCamera(-3, 3, 3, -3, 0.01, 50);
  camera.position.set(0, 4, 12);
  camera.lookAt(0, 0.16, 0);
  const wings: T.Object3D[] = [];
  bouquet.traverse((node) => {
    if (node.userData.side) wings.push(node);
  });
  // Measure the actual vertices, including instances, over the full turn.
  const v = new T.Vector3(),
    m = new T.Matrix4();
  bouquet.updateMatrixWorld();
  let radius = 0,
    height = 0;
  bouquet.traverse((node) => {
    if (!(node instanceof T.Mesh || node instanceof T.Points)) return;
    const positions = node.geometry.attributes.position;
    for (let i = 0; i < (node instanceof T.InstancedMesh ? node.count : 1); i++) {
      if (node instanceof T.InstancedMesh) {
        node.getMatrixAt(i, m);
        m.premultiply(node.matrixWorld);
      } else m.copy(node.matrixWorld);
      for (let j = 0; j < positions.count; j++) {
        v.fromBufferAttribute(positions, j).applyMatrix4(m);
        const r = Math.hypot(v.x, v.z);
        radius = Math.max(radius, r);
        height = Math.max(height, 0.953 * Math.abs(v.y - 0.16) + 0.305 * r);
      }
    }
  });
  function resize(aspect: number, margin = 1.05) {
    const h = Math.max(height, radius / aspect) * margin;
    Object.assign(camera, { top: h, bottom: -h, left: -h * aspect, right: h * aspect });
    camera.updateProjectionMatrix();
  }
  function pose(angle: number, time: number) {
    bouquet.rotation.y = angle;
    for (const wing of wings) wing.rotation.y = wing.userData.side * (0.6 + 0.56 * Math.sin(time));
  }
  function dispose() {
    bouquet.traverse((node) => {
      if (node instanceof T.Mesh || node instanceof T.Points) {
        node.geometry.dispose();
        node.material.dispose();
        if (node instanceof T.InstancedMesh) node.dispose();
      }
    });
  }
  return { scene, camera, resize, pose, dispose };
}
