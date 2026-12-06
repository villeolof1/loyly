export const rooms = {
  winter: {
    beds: [{ name: 'snow', level: .17 }],
    fire: 'iron-fire', fireLevel: .50, fireTone: -3.1,
    warm: 83, pourLevel: 1.32, whiskLevel: 1.16,
    wide: {
      width: 1536, height: 1024, effectScale: 1.02, ladleWidth: 222,
      bucket: { x: 634, y: 637, lip: 657 },
      stones: { x: 1066, y: 632 },
      whisk: { x: 521, y: 820, width: 183, angle: -14 },
      gauge: { x: 847, y: 526, size: 96 },
      pane: { x: 533, y: 101, w: 457, h: 304 },
      stove: {
        door: { x: 992, y: 691, w: 208, h: 159 },
        glass: { x: 1021, y: 717, w: 124, h: 108 },
        sample: { x: 993, y: 664, w: 188, h: 26 }
      }
    },
    portrait: {
      width: 1024, height: 1536, effectScale: 1.18, ladleWidth: 213, positionX: .64,
      bucket: { x: 461, y: 951, lip: 982 },
      stones: { x: 794, y: 884 },
      whisk: { x: 355, y: 1152, width: 198, angle: -12 },
      gauge: { x: 633, y: 727, size: 110 },
      pane: { x: 285, y: 223, w: 470, h: 348 },
      stove: {
        door: { x: 711, y: 963, w: 210, h: 182 },
        glass: { x: 753, y: 992, w: 110, h: 128 },
        sample: { x: 716, y: 928, w: 188, h: 30 }
      }
    }
  },
  storm: {
    beds: [{ name: 'rain', level: .19 }, { name: 'roof', level: .20 }],
    fire: 'fire', fireLevel: .35, fireTone: -4,
    warm: 85, pourLevel: 1.08, whiskLevel: 1.18,
    wide: {
      width: 1536, height: 1024, effectScale: 1.02, ladleWidth: 226,
      bucket: { x: 991, y: 687, lip: 712 },
      stones: { x: 476, y: 486 },
      whisk: { x: 1000, y: 835, width: 181, angle: -13 },
      gauge: { x: 753, y: 580, size: 93 },
      pane: { x: 524, y: 99, w: 655, h: 320, lake: { x: 924, y: 309, w: 246, h: 104 } },
      stove: {
        door: { x: 370, y: 617, w: 232, h: 212 },
        glass: { x: 406, y: 653, w: 152, h: 141 },
        sample: { x: 374, y: 569, w: 214, h: 44 }
      }
    },
    portrait: {
      width: 1024, height: 1536, effectScale: 1.20, ladleWidth: 218, positionX: .25,
      bucket: { x: 643, y: 870, lip: 899 },
      stones: { x: 247, y: 691 },
      whisk: { x: 493, y: 1084, width: 183, angle: -12 },
      gauge: { x: 463, y: 713, size: 110 },
      pane: { x: 278, y: 201, w: 484, h: 335, lake: { x: 557, y: 441, w: 198, h: 89 },
        clip: [[272,182],[766,201],[766,541],[272,541]] },
      stove: {
        door: { x: 134, y: 839, w: 252, h: 268 },
        glass: { x: 171, y: 880, w: 163, h: 191 },
        sample: { x: 142, y: 775, w: 231, h: 57 }
      }
    }
  }
};
