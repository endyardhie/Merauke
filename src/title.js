// Layar masuk: kamera sinematik mengitari mobil di depan Masjid Raya saat senja.
export const TITLE_VIEW = {
  portrait: { ref: 0.4, pos: [12, 0.7, -2.4], look: [-2, 3.4, -0.6], fov: 58, shift: -0.085 },
  landscape: { ref: 1.6, pos: [8.6, 0.75, -1.6], look: [0, 2.1, -0.2], fov: 36, shift: -0.17 }, // mobil di kanan, logo di kiri
};
export function createTitle({ camera, scene, car, carMesh }) {
  let t = 0;
  const c = Math.cos(car.heading), s = Math.sin(car.heading);
  const size = Math.max(0.6, carMesh.userData.size[0] / 5.4); // motor didekati, truk dijauhi
  const at = ([x, y, z]) => [car.x + (x * c + z * s) * size, y * size, car.z + (z * c - x * s) * size]; // titik relatif terhadap mobil
  const fov = camera.fov;
  return {
    update(dt) {
      t += dt;
      const v = innerWidth < innerHeight ? TITLE_VIEW.portrait : TITLE_VIEW.landscape, k = Math.sin(t * 0.22);
      camera.aspect = innerWidth / innerHeight;
      // layar lebih sempit dari acuan: lebarkan sudut supaya mobil tidak terpotong
      camera.fov = 2 * Math.atan(Math.tan(v.fov * Math.PI / 360) * Math.max(1, v.ref / camera.aspect)) * 180 / Math.PI;
      camera.position.set(...at([v.pos[0] - 0.5 * Math.abs(k), v.pos[1] + 0.12 * Math.abs(k), v.pos[2] - k * 0.9])); camera.lookAt(...at(v.look));
      camera.setViewOffset(innerWidth, innerHeight, v.shift * innerWidth, 0, innerWidth, innerHeight);
      carMesh.rotation.y = car.heading - 0.62;
      for (const l of carMesh.userData.headlights) l.intensity = 0; // sorot lampu menyilaukan dari sudut ini
      scene.environmentIntensity = 1.35; // sisi mobil yang membelakangi matahari tetap terang
    },
    end() { camera.clearViewOffset(); camera.fov = fov; camera.updateProjectionMatrix(); },
  };
}
