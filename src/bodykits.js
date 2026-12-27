import { carPanels } from './cars.js'
import { additions, firstCar } from './airframes.js'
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
      const s = new T.Shape(
        outline.map(([x, z]) => new T.Vector2(id === 'wing3' ? 1.4 + (x - 1.4) * 0.77 : x, z))
      )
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
    if (id.startsWith('hull') && Number(id.slice(4)) >= firstCar) {
      const airframe = Number(id.slice(4))
      for (const [material, a, b, c] of carPanels(airframe)) {
        if (!surfaces.has(material)) surfaces.set(material, [])
        const other = ([x, y, z]) => [-x, y, z]
        surfaces.get(material).push(...a, ...b, ...c, ...other(c), ...other(b), ...other(a))
      }
      for (const [finish, radius, z, depth] of [
        ['Titanium', 0.59, 2.66, 0.33],
        ['Carbon', 0.53, 2.826, 0.045],
        ['Plasma', 0.465, 2.86, 0.04],
        ['Core', 0.29, 2.89, 0.04]
      ]) {
        add(
          finish,
          new T.CylinderGeometry(radius, radius, depth, 16)
            .rotateX(Math.PI / 2)
            .scale(1, 0.82, 1)
            .translate(1.15, -0.04, z)
        )
      }
    } else if (id.startsWith('hull')) {
      const n = Number(id.slice(4)) - 1
      const design = additions[n - 4]
      // Cross sections (z, half-width, spine, keel) form a faceted monocoque.
      const nose = design ? -design[1] : [-3.35, -4.12, -2.88, -3.74][n]
      const beam = design?.[2] ?? [1.21, 0.83, 1.32, 0.95][n]
      const shell = (finish, sections) => {
        const coords = []
        const rings = sections.map(([z, w, h, l]) => [
          [0, h, z],
          [w * 0.66, h - 0.04, z],
          [w, (h + l) * 0.5, z],
          [w * 0.72, l, z],
          [0, l, z]
        ])
        for (let i = 1; i < rings.length; i++) {
          const a = rings[i - 1],
            b = rings[i]
          for (let j = 0; j < 4; j++)
            coords.push(...a[j], ...b[j], ...a[j + 1], ...a[j + 1], ...b[j], ...b[j + 1])
        }
        for (const [ring, front] of [
          [rings[0], true],
          [rings.at(-1), false]
        ])
          for (let j = 1; j < 4; j++)
            coords.push(...ring[0], ...ring[front ? j : j + 1], ...ring[front ? j + 1 : j])
        const g = new T.BufferGeometry()
        g.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
        add(finish, g)
      }
      shell('Vermilion', [
        [nose, 0.12, 0.08, -0.14],
        [-1.58, beam * 0.7, 0.34, -0.36],
        [0.28, beam, 0.55, -0.49],
        [1.02, 0.93, 0.55, -0.43],
        [2.38, 0.74, 0.55, -0.28],
        [2.86, 0.54, 0.14, -0.13]
      ])
      shell('Titanium', [
        [-2.15, 0.12, 0.31, 0.1],
        [-0.46, 0.71, 0.94, 0.22],
        [0.64, 0.59, 0.76, 0.32],
        [1.02, 0.36, 0.59, 0.36]
      ])
      shell('Canopy', [
        [-2.12, 0.1, 0.34, 0.24],
        [-0.46, 0.67, 1.01, 0.34],
        [0.59, 0.56, 0.82, 0.48],
        [0.96, 0.31, 0.61, 0.49]
      ])
      const plan =
        design?.[5] ??
        [
          [
            [0.53, -1.96],
            [2.94, -0.21],
            [3.21, 1.35],
            [2.41, 2.18],
            [1.32, 1.53],
            [0.52, 1.18]
          ],
          [
            [0.44, -0.91],
            [1.13, -0.43],
            [2.96, 2.39],
            [3, 3.13],
            [1.04, 2.12],
            [0.52, 1.41]
          ],
          [
            [0.55, -2.21],
            [2.92, -2.67],
            [2.96, -1.46],
            [1.91, -0.71],
            [2.45, 2.07],
            [0.58, 1.51]
          ],
          [
            [0.51, -1.73],
            [1.73, -0.48],
            [2.94, -2.09],
            [2.79, 0.56],
            [1.71, 2.17],
            [0.56, 1.82]
          ]
        ][n]
      const slope = design?.[3] ?? [0.03, 0.23, 0.02, 0.32][n]
      wing('Carbon', plan, 0.1, 0.29, slope)
      const inset = (k) => plan.map(([x, z]) => [1.62 + (x - 1.62) * k, z * k])
      wing('Amber', inset(0.97), 0.147, 0.05, slope)
      wing('Porcelain', inset(0.88), 0.197, 0.05, slope)
      wing('Vermilion', inset(0.67), 0.242, 0.05, slope)
      function tube(mat, z, len, front, rear) {
        const g = new T.CylinderGeometry(rear, front, len, n === 2 ? 8 : 16)
        add(
          mat,
          g
            .rotateX(Math.PI / 2)
            .scale(1, 0.84, 1)
            .translate(1.15, -0.04, z)
        )
      }
      tube('Carbon', 0.37, 3.85, 0.28, 0.66)
      tube('Porcelain', 0.68, 2.56, 0.39, 0.7)
      tube('Amber', 1.92, 0.16, 0.72, 0.71)
      tube('Vermilion', 2.21, 0.43, 0.71, 0.67)
      tube('Titanium', 2.6, 0.36, 0.68, 0.62)
      tube('Carbon', 2.81, 0.08, 0.6, 0.59)
      tube('Plasma', 2.86, 0.04, 0.5, 0.5)
      tube('Core', 2.89, 0.03, 0.36, 0.36)
      for (const [z, r] of [
        [2.41, 0.68],
        [2.72, 0.63],
        [2.87, 0.54]
      ])
        add('Plasma', new T.TorusGeometry(r, 0.026, 6, 20).scale(1, 0.84, 1).translate(1.15, -0.04, z))
      for (let i = 0; i < 5; i++)
        add(
          'Carbon',
          new T.BoxGeometry(0.35, 0.055, 0.085).translate(1.15, 0.488 + i * 0.012, 1.06 + i * 0.145)
        )
      const finHeight = design?.[4] ?? [0.48, 1.14, 0.76, 1.34][n]
      function fin(mat, x, size) {
        const path = new T.Shape(
          [
            [0, 0],
            [0.89, finHeight],
            [1.24, finHeight],
            [1.02, 0.12],
            [1.17, 0]
          ].map(([z, y]) => new T.Vector2(z * size, y * size))
        )
        const g = new T.ExtrudeGeometry(path, { depth: 0.066, bevelEnabled: false })
        add(
          mat,
          g
            .rotateY(-Math.PI / 2)
            .rotateZ(-0.31)
            .translate(x, 0.31, 1.08)
        )
      }
      if (design) {
        const tip = plan.reduce((a, b) => (a[0] > b[0] ? a : b))
        const x = tip[0] * 0.85 + 1.62 * 0.15,
          y = 0.19 + (x - 1.6) * slope,
          z = tip[1] * 0.85
        if (n % 3 === 1) {
          const len = n === 5 ? 1.9 : 1.24
          add(
            'Titanium',
            new T.CylinderGeometry(0.14, 0.075, len, 8).rotateX(Math.PI / 2).translate(x, y, z)
          )
          add('Plasma', new T.TorusGeometry(0.142, 0.027, 6, 12).translate(x, y, z + len * 0.49))
        } else if (n % 3 === 2) {
          for (const side of [-1, 1])
            add('Plasma', new T.BoxGeometry(0.09, 0.14, 0.48).translate(x - 0.12, y, z + side * 0.22))
        } else {
          const blade = new T.BoxGeometry(0.11, 0.86, 0.78).rotateX(0.42).rotateZ(-0.16)
          add('Vermilion', blade.translate(x, y + 0.23, z))
          add(
            'Plasma',
            new T.BoxGeometry(0.13, 0.07, 0.74).rotateX(0.42).translate(x + 0.06, y + 0.63, z + 0.16)
          )
        }
        if (n === 8 || n === 11 || n === 13) {
          wing(
            'Amber',
            [
              [0.47, -2.24],
              [1.96, -2.54],
              [1.77, -1.95],
              [0.48, -1.43]
            ],
            0.33,
            0.1,
            0.08
          )
        }
      }
      fin('Amber', 1.35, 1)
      fin('Vermilion', 1.37, 0.9)
      fin('Plasma', 1.39, 0.62)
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
    if (id === 'wing3') {
      wing(
        'Carbon',
        [
          [1.36, -0.96],
          [3.64, 1.55],
          [3.48, 2.71],
          [2.11, 1.92],
          [1.42, 1.25]
        ],
        0.23,
        0.155,
        0.32
      )
      wing(
        'Porcelain',
        [
          [1.53, -0.65],
          [3.6, 1.56],
          [3.48, 2.1],
          [1.67, 0.68]
        ],
        0.265,
        0.039,
        0.32
      )
      wing(
        'Plasma',
        [
          [1.86, 1.05],
          [3.51, 2.25],
          [3.47, 2.42],
          [1.86, 1.2]
        ],
        0.269,
        0.052,
        0.32
      )
      wing(
        'Vermilion',
        [
          [3.18, 1.53],
          [3.75, 0.42],
          [3.63, 1.62],
          [3.38, 2.63]
        ],
        // Anchor at the carbon panel where the winglet starts (x = 2.77).
        0.23 - (1.65 - 0.32) * (2.77 - 1.6),
        0.16,
        1.65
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
      if (id === 'engine3') {
        for (let j = 0; j < 4; j++) {
          rim('Titanium', 2.98 + j * 0.095, 0.54 - j * 0.025, 0.041)
          rim('Plasma', 3.02 + j * 0.095, 0.54 - j * 0.025, 0.019)
        }
      } else if (pulse) {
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
    const hull = 'hull' + (workshop?.airframe || 0)
    if (workshop?.airframe && !assemblies.has(hull)) build(hull)
    const wing = 'wing' + (workshop?.wing || 0)
    const engine = 'engine' + (workshop?.engine || 0)
    if (workshop?.wing && !assemblies.has(wing)) build(wing)
    if (workshop?.engine && !assemblies.has(engine)) build(engine)
    for (const [id, part] of assemblies) part.visible = id === hull || id === wing || id === engine
  }
}
