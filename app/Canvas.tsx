"use client";
import { useEffect, useRef, useState } from "react";
import { WebGLRenderer, type Texture } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { studio } from "@/lib/flower/scene";
import type { BouquetRecipe } from "@/lib/recipe/schema";

export default function Canvas({
  recipe,
  photo,
  paused,
}: {
  recipe: BouquetRecipe;
  photo?: Texture;
  paused: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const stop = useRef(paused);
  const [error, setError] = useState(false);
  useEffect(() => {
    stop.current = paused;
  }, [paused]);
  useEffect(() => {
    const canvas = ref.current!;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      setError(true);
      return;
    }
    const model = studio(recipe, photo);
    const orbit = new OrbitControls(model.camera, canvas);
    orbit.target.y = 0.16;
    orbit.enablePan = false;
    orbit.minZoom = 0.7;
    orbit.maxZoom = 2.4;
    orbit.enableDamping = true;
    orbit.autoRotateSpeed = 0.55;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const observer = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      model.resize(w / h, 1.01);
    });
    observer.observe(canvas);
    let last = performance.now(),
      elapsed = 0;
    renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      orbit.autoRotate = !stop.current;
      if (!stop.current) elapsed += dt;
      orbit.update(dt);
      model.pose(0, elapsed * 8);
      renderer.render(model.scene, model.camera);
    });
    return () => {
      observer.disconnect();
      orbit.dispose();
      model.dispose();
      renderer.dispose();
    };
  }, [recipe, photo]);
  return error ? (
    <p>Enable WebGL to see your bouquet.</p>
  ) : (
    <canvas ref={ref} aria-label="Interactive 3D bouquet" />
  );
}
