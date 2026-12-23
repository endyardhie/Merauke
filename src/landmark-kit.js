// Alat bantu bangunan landmark: material, tekstur kanvas, dan poligon tabrakan.
import * as THREE from 'three';

export const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// Objek di grup → poligon tabrakan dunia dari persegi lokal.
export function rectPoly(group, cx, cz, w, d) {
  const c = Math.cos(group.rotation.y), s = Math.sin(group.rotation.y), out = [];
  for (const [lx, lz] of [[cx - w / 2, cz - d / 2], [cx + w / 2, cz - d / 2], [cx + w / 2, cz + d / 2], [cx - w / 2, cz + d / 2]])
    out.push(group.position.x + lx * c + lz * s, group.position.z - lx * s + lz * c);
  return out;
}
export function circlePoly(x, z, r, n = 10) {
  const p = [];
  for (let i = 0; i < n; i++) p.push(x + Math.cos(i / n * Math.PI * 2) * r, z + Math.sin(i / n * Math.PI * 2) * r);
  return p;
}
// Hadapkan grup (sisi depan = −Z lokal) ke jalan terdekat.
export function faceRoad(group, net, x, z, filter = null) {
  const n = (filter && net.nearest(x, z, 200, filter)) || net.nearest(x, z, 200);
  group.position.set(x, 0, z);
  if (n) group.rotation.y = Math.atan2(-(n.px - x), -(n.pz - z));
  return n;
}
export const add = (g, geo, m, x, y, z, shadow = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; g.add(o); return o; };
