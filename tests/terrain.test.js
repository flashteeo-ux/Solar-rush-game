import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Object3D } from 'three'
import { tracks, makeCourse } from '../src/course.js'
import { createTerrain } from '../src/terrain.js'

for (const [variant, track] of tracks.slice(0, 3).entries()) {
  test(track.name + ' / terrain streams, regenerates and frees its resources', () => {
    const scene = new Scene()
    const sentinel = new Object3D()
    scene.add(sentinel)
    const terrain = createTerrain(scene, makeCourse(variant), variant)
    const sections = () => scene.children.filter((child) => child !== sentinel)
    const start = sections()
    assert.ok(start.length)
    const material = start[0].material
    let released = 0
    material.addEventListener('dispose', () => released++)

    function watchSections() {
      const meshes = sections()
      assert.ok(meshes.length)
      const disposed = new Set()
      for (const { geometry, material: current } of meshes) {
        assert.equal(current, material)
        const { position, color } = geometry.attributes
        assert.ok(position.count > 0 && position.count === color.count)
        assert.ok(position.array.every(Number.isFinite))
        geometry.addEventListener('dispose', () => disposed.add(geometry))
      }
      return () => assert.equal(disposed.size, meshes.length)
    }

    // Jump far enough to replace every section, then simulate a restart.
    let checkReleased = watchSections()
    for (const s of [track.length, 0]) {
      terrain.update(s)
      checkReleased()
      assert.equal(released, 0)
      checkReleased = watchSections()
    }
    const restart = sections()
    assert.equal(restart.length, start.length)
    for (const [i, mesh] of restart.entries()) {
      const before = start[i].geometry.attributes
      const after = mesh.geometry.attributes
      assert.deepEqual(after.position.array, before.position.array)
      assert.deepEqual(after.color.array, before.color.array)
    }
    terrain.dispose()
    checkReleased()
    assert.equal(released, 1)
    assert.deepEqual(scene.children, [sentinel])
  })
}
