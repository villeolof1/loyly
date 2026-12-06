export const rooms = {
  winter: {
    bed: 'snow', bedLevel: .33, warm: 81,
    wide: {
      width: 1536, height: 1024, effectScale: 1.05, ladleWidth: 188,
      bucket: { x: 436, y: 657, lip: 669 },
      stones: { x: 962, y: 534 },
      gauge: { x: 638, y: 499, size: 108 },
      pane: { x: 423, y: 153, w: 793, h: 237 }
    },
    portrait: {
      width: 1024, height: 1536, effectScale: 1.26, ladleWidth: 203,
      bucket: { x: 263, y: 1114, lip: 1130 },
      stones: { x: 652, y: 884 },
      gauge: { x: 265, y: 841, size: 129 },
      pane: { x: 158, y: 391, w: 719, h: 314 }
    }
  },
  storm: {
    bed: 'rain', bedLevel: .55, warm: 85,
    wide: {
      width: 1536, height: 1024, effectScale: 1.08, ladleWidth: 229,
      bucket: { x: 1179, y: 609, lip: 630 },
      stones: { x: 686, y: 492 },
      gauge: { x: 967, y: 605, size: 96 },
      pane: { x: 140, y: 77, w: 1189, h: 360 },
      fire: { x: 706, y: 773, radius: 104 }
    },
    portrait: {
      width: 1024, height: 1536, effectScale: 1.22, ladleWidth: 231,
      bucket: { x: 723, y: 967, lip: 986 },
      stones: { x: 276, y: 834 },
      gauge: { x: 482, y: 851, size: 119 },
      pane: { x: 105, y: 163, w: 828, h: 566 },
      fire: { x: 268, y: 1152, radius: 113 }
    }
  }
};
