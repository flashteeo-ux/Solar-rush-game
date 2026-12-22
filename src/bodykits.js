import * as T from 'three'

// Kit geometry is shared across the grid. Each racer keeps its own paint materials.
const templates = new Map()

function buildKit(index) {
  const batches = new Map()
  function part(finish, geometry) {
    const mesh = geometry.index ? geometry.toNonIndexed() : geometry
    const points = mesh.attributes.position
    if (!batches.has(finish)) batches.set(finish, [])
    const batch = batches.get(finish)
    // Mirror about the fuselage and reverse the winding on the port side.
    for (let i = 0; i < points.count; i += 3) {
      for (let j = 0; j < 3; j++) {
        batch.push(points.getX(i + j), points.getY(i + j), points.getZ(i + j))
      }
      for (let j = 2; j >= 0; j--) {
        batch.push(-points.getX(i + j), points.getY(i + j), points.getZ(i + j))
      }
    }
  }
  function plate(finish, outline, depth, bevel, transform) {
    const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)))
    const g = new T.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelSegments: 1,
      bevelSize: bevel,
      bevelThickness: bevel
    })
    part(finish, g.applyMatrix4(transform))
  }
  if (index === 1) {
    // Forward swept, positive dihedral wings. Apply the same slope to the paint inlays.
    function foil(color, y, depth, edge, outline) {
      plate(
        color,
        outline,
        depth,
        edge,
        new T.Matrix4().set(1.085, 0, 0, -0.1275, 0.37, 0, -1, y - 0.555, 0, 1, 0, 0, 0, 0, 0, 1)
      )
    }
    foil('Carbon', 0.095, 0.189, 0.032, [
      [1.16, -0.52],
      [3.23, -1.87],
      [3.43, -1.87],
      [3.17, -0.31],
      [1.86, 1.21]
    ])
    foil('Porcelain', 0.154, 0.111, 0.022, [
      [1.31, -0.52],
      [3.26, -1.82],
      [3.4, -1.75],
      [3.085, -0.37],
      [1.88, 1.06]
    ])
    foil('Vermilion', 0.192, 0.14, 0.021, [
      [1.47, -0.66],
      [3.37, -1.99],
      [3.49, -1.95],
      [3.32, -1.42],
      [1.67, -0.23]
    ])
    foil('Vermilion', 0.194, 0.186, 0.018, [
      [3.13, -1.68],
      [3.49, -2.09],
      [3.195, -0.312],
      [2.95, -0.071]
    ])
    foil('Amber', 0.181, 0.014, 0.004, [
      [1.82, -0.224],
      [3.12, -1.168],
      [3.107, -1.083],
      [1.851, -0.16]
    ])
    for (let i = 0; i < 3; i++) {
      const x = 2.06 + i * 0.257
      const z = 0.703 - i * 0.294
      foil('Carbon', 0.184, 0.015, 0, [
        [x, z],
        [x + 0.128, z - 0.145],
        [x + 0.243, z - 0.757],
        [x + 0.115, z - 0.617]
      ])
    }
    foil('Plasma', 0.062, 0.058, 0.006, [
      [3.17, -0.325],
      [2.35, 0.651],
      [2.32, 0.645],
      [3.115, -0.343]
    ])

    // Two dorsal stabilizers. Their roots straddle the engine cover and leave 07 visible.
    function fin(color, x, depth, edge, outline) {
      plate(
        color,
        outline,
        depth,
        edge,
        new T.Matrix4().set(0, 0.19, -1, x, 0, 1, 0, 0, 1.085, 0, 0, -0.1275, 0, 0, 0, 1)
      )
    }
    fin('Carbon', 1.097, 0.21, 0.032, [
      [-0.51, 0.22],
      [0.353, 0.858],
      [1.952, 0.689],
      [2.169, 0.309]
    ])
    fin('Porcelain', 1.029, 0.106, 0.024, [
      [-0.52, 0.337],
      [1.528, 1.83],
      [1.99, 1.872],
      [1.604, 0.535]
    ])
    fin('Vermilion', 1.053, 0.152, 0.017, [
      [0.08, 0.842],
      [1.584, 1.975],
      [2.071, 1.992],
      [1.932, 1.57],
      [1.35, 1.546]
    ])
    fin('Vermilion', 1.054, 0.157, 0.013, [
      [1.23, 0.741],
      [1.7, 1.631],
      [1.918, 1.61],
      [1.604, 0.705]
    ])
    fin('Amber', 1.052, 0.14, 0.005, [
      [0.353, 0.87],
      [1.293, 1.395],
      [1.191, 1.222],
      [0.581, 0.864]
    ])
    fin('Plasma', 1.01, 0.066, 0.008, [
      [1.927, 1.563],
      [1.934, 1.439],
      [1.713, 0.715],
      [1.644, 0.706]
    ])
  } else {
    // Titan. Outboard twelve-facet turbine stacks, separate wall rings and recessed optics.
    const cx = 2.467,
      cy = 0.012
    function drum(color, start, end, front, aft = front) {
      const g = new T.CylinderGeometry(aft, front, end - start, 12, 1, false, Math.PI / 12)
      part(color, g.rotateX(Math.PI / 2).translate(cx, cy, (start + end) / 2))
    }
    drum('Carbon', -0.805, 0.221, 0.372, 0.607)
    drum('Titanium', -0.843, -0.743, 0.402, 0.42)
    drum('Carbon', -0.854, -0.84, 0.32)
    drum('Plasma', -0.867, -0.85, 0.205)
    drum('Graphite', -0.884, -0.864, 0.162)
    drum('Porcelain', -0.221, 0.43, 0.536, 0.646)
    drum('Vermilion', 0.431, 0.665, 0.647)
    drum('Carbon', 0.66, 1.89, 0.631, 0.625)
    drum('Porcelain', 0.766, 1.736, 0.64, 0.681)
    drum('Vermilion', 1.732, 2.017, 0.686, 0.67)
    drum('Titanium', 2.015, 2.12, 0.65, 0.614)
    drum('Amber', 2.117, 2.187, 0.613)
    drum('Carbon', 2.187, 2.524, 0.615, 0.531)
    drum('Titanium', 2.319, 2.411, 0.604, 0.593)
    drum('Plasma', 2.414, 2.45, 0.571)
    drum('Titanium', 2.495, 2.572, 0.561, 0.522)
    drum('Carbon', 2.568, 2.581, 0.463)
    drum('Plasma', 2.58, 2.591, 0.367)
    drum('Graphite', 2.588, 2.599, 0.267)
    drum('Core', 2.597, 2.605, 0.135)

    function armor(color, x, width, edge, outline) {
      plate(
        color,
        outline,
        width,
        edge,
        new T.Matrix4().set(0, 0, -1, x, 0, 1, 0, 0, 1.085, 0, 0, -0.1275, 0, 0, 0, 1)
      )
    }
    armor('Graphite', 2.502, 1, 0.032, [
      [-0.97, -0.131],
      [0.306, 0.389],
      [1.82, 0.334],
      [2.193, -0.361],
      [0.238, -0.429]
    ])
    armor('Porcelain', 2.838, 0.729, 0.041, [
      [-0.57, 0.202],
      [0.324, 0.763],
      [1.674, 0.801],
      [2.119, 0.346],
      [0.273, 0.224]
    ])
    armor('Vermilion', 2.526, 0.232, 0.018, [
      [-0.39, 0.352],
      [0.303, 0.842],
      [1.649, 0.873],
      [2.012, 0.533],
      [0.516, 0.376]
    ])
    armor('Vermilion', 3.135, 0.178, 0.032, [
      [-0.22, -0.053],
      [0.249, 0.235],
      [1.815, 0.265],
      [2.243, -0.165],
      [0.102, -0.269]
    ])
    for (let i = 0; i < 4; i++) {
      const z = 0.421 + i * 0.267
      armor('Carbon', 3.193, 0.065, 0.009, [
        [z, 0.17],
        [z + 0.135, 0.17],
        [z + 0.272, -0.124],
        [z + 0.14, -0.124]
      ])
    }
    armor('Carbon', 1.46, 0.615, 0.033, [
      [-0.33, 0.341],
      [0.873, 0.95],
      [1.695, 0.972],
      [2.235, 0.411]
    ])
    armor('Vermilion', 1.485, 0.66, 0.02, [
      [-0.211, 0.443],
      [0.89, 1.022],
      [1.679, 1.046],
      [1.9, 0.862],
      [0.682, 0.733]
    ])
    for (let i = 0; i < 3; i++) {
      const z = 1.74 + i * 0.15,
        y = 0.977 - i * 0.15
      armor('Titanium', 1.453, 0.592, 0.01, [
        [z, y],
        [z + 0.115, y],
        [z + 0.115, y - 0.077],
        [z, y - 0.077]
      ])
    }
  }
  return Array.from(batches, ([finish, positions]) => {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.computeVertexNormals()
    return [finish, g]
  })
}

export function addKits(model, materials) {
  const kits = new Map()
  return function setKit(index) {
    if ((index === 1 || index === 2) && !kits.has(index)) {
      if (!templates.has(index)) templates.set(index, buildKit(index))
      const group = new T.Group()
      group.name = index === 1 ? 'Falcon' : 'Titan'
      for (const [finish, geometry] of templates.get(index)) {
        group.add(new T.Mesh(geometry, materials[finish]))
      }
      kits.set(index, group)
      model.add(group)
    }
    for (const [id, group] of kits) group.visible = id === index
  }
}

// Optional parts are client-side cosmetics. The collision profile is unchanged.
// Each mirrored assembly uses one draw call per material.
export function customParts(model, materials) {
  const assemblies = new Map()
  function build(id) {
    const surfaces = new Map()
    function add(finish, g) {
      const a = (g.index ? g.toNonIndexed() : g).attributes.position
      if (!surfaces.has(finish)) surfaces.set(finish, [])
      const coords = surfaces.get(finish)
      for (let i = 0; i < a.count; i += 3) {
        for (const side of [1, -1]) {
          for (let j = 0; j < 3; j++) {
            const k = i + (side === 1 ? j : 2 - j)
            coords.push(side * a.getX(k), a.getY(k), a.getZ(k))
          }
        }
      }
    }
    function wing(finish, outline, height, thickness, slope) {
      const s = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, z)))
      const g = new T.ExtrudeGeometry(s, {
        depth: thickness,
        bevelSize: 0.012,
        bevelThickness: 0.014,
        bevelSegments: 1
      })
      // Dihedral raises the wing tips to frame the vehicle without hiding it.
      g.applyMatrix4(
        new T.Matrix4().set(1, 0, 0, 0, slope, 0, -1, height - 1.6 * slope, 0, 1, 0, 0, 0, 0, 0, 1)
      )
      add(finish, g)
    }
    if (id === 'wing1') {
      const outline = [
        [1.28, -0.62],
        [3.11, 1.46],
        [3.17, 2.43],
        [1.43, 1.53]
      ]
      wing('Carbon', outline, 0.22, 0.17, 0.2)
      wing(
        'Porcelain',
        [
          [1.57, -0.15],
          [3.08, 1.53],
          [3.095, 2.29],
          [1.67, 1.48]
        ],
        0.27,
        0.035,
        0.2
      )
      wing(
        'Vermilion',
        [
          [1.65, -0.1],
          [3.1, 1.52],
          [3.11, 1.92],
          [1.61, 0.49]
        ],
        0.312,
        0.052,
        0.2
      )
      wing(
        'Plasma',
        [
          [1.61, 1.64],
          [3.17, 2.38],
          [3.17, 2.44],
          [1.61, 1.7]
        ],
        0.207,
        0.09,
        0.2
      )
    }
    if (id === 'wing2') {
      wing(
        'Carbon',
        [
          [1.14, 0.18],
          [2.68, 0.8],
          [2.91, 2.62],
          [1.45, 2.19]
        ],
        0.29,
        0.22,
        0.67
      )
      wing(
        'Vermilion',
        [
          [1.33, 0.31],
          [2.67, 0.89],
          [2.83, 2.42],
          [1.43, 2.08]
        ],
        0.34,
        0.046,
        0.67
      )
      wing(
        'Amber',
        [
          [2.13, 0.72],
          [2.31, 0.79],
          [2.55, 2.31],
          [2.38, 2.26]
        ],
        0.381,
        0.03,
        0.67
      )
      wing(
        'Plasma',
        [
          [2.69, 0.82],
          [2.73, 0.83],
          [2.96, 2.6],
          [2.915, 2.62]
        ],
        0.27,
        0.125,
        0.67
      )
      wing(
        'Porcelain',
        [
          [2.75, 1.63],
          [3.18, 2.68],
          [3.13, 3.11],
          [2.82, 2.52]
        ],
        1.04,
        0.085,
        0.27
      )
    }
    if (id.startsWith('engine')) {
      const pulse = id === 'engine1'
      function rim(finish, z, radius, depth) {
        const ring = new T.TorusGeometry(radius, depth, 6, pulse ? 24 : 12)
        add(finish, ring.scale(1, 0.813, 1).translate(1.15, -0.04, z))
      }
      rim('Carbon', 2.82, 0.603, 0.07)
      rim(pulse ? 'Amber' : 'Vermilion', 2.89, 0.593, 0.044)
      rim('Plasma', 2.925, 0.554, pulse ? 0.035 : 0.018)
      if (pulse) {
        rim('Plasma', 2.976, 0.503, 0.02)
      } else {
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6
          const blade = new T.BoxGeometry(0.129, 0.195, 0.34)
          blade.rotateY(0.23).rotateX(0.18).translate(0.61, 0, 0).rotateZ(a).scale(1, 0.815, 1)
          add(i % 3 === 0 ? 'Amber' : 'Titanium', blade.translate(1.15, -0.04, 2.9))
        }
      }
    }
    const assembly = new T.Group()
    assembly.name = id
    for (const [finish, coords] of surfaces) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
      geo.computeVertexNormals()
      const mesh = new T.Mesh(geo, materials[finish])
      mesh.layers.enable(1)
      assembly.add(mesh)
    }
    assemblies.set(id, assembly)
    model.add(assembly)
  }
  return function equip(workshop) {
    const wing = 'wing' + (workshop?.wing || 0)
    const engine = 'engine' + (workshop?.engine || 0)
    if (workshop?.wing && !assemblies.has(wing)) build(wing)
    if (workshop?.engine && !assemblies.has(engine)) build(engine)
    for (const [id, part] of assemblies) part.visible = id === wing || id === engine
  }
}
