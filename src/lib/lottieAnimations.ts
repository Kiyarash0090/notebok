// Custom vector Lottie JSON animations tailored to NIVRA's Natural Tones palette.
// Colors:
//   Forest Sage (#4A6D22): [0.29, 0.427, 0.133, 1]
//   Soft Sage   (#D0E8B2): [0.816, 0.91, 0.698, 1]
//   Deep Pine   (#1A3700): [0.102, 0.216, 0, 1]
//   Warm Gold   (#FFE086): [1, 0.878, 0.525, 1]
//   Amber Ink   (#8B6814): [0.545, 0.408, 0.078, 1]

const EASE_IN_OUT = { i: { x: [0.42], y: [1] }, o: { x: [0.58], y: [0] } };
const EASE_IN_OUT_2D = { i: { x: 0.42, y: 1 }, o: { x: 0.58, y: 0 } };

// 1. Expanding Pulse Halo Ring (frames the NIVRA logo on LoadingScreen & AuthScreen)
export const pulseRingLottie = {
  v: '5.7.4',
  fr: 60,
  ip: 0,
  op: 120,
  w: 120,
  h: 120,
  nm: 'nivra-pulse-ring',
  ddd: 0,
  assets: [],
  layers: [
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: 'OuterRing',
      sr: 1,
      ks: {
        o: {
          a: 1,
          k: [
            { t: 0, s: [65], ...EASE_IN_OUT },
            { t: 75, s: [0], ...EASE_IN_OUT },
            { t: 120, s: [0] },
          ],
        },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [60, 60, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: {
          a: 1,
          k: [
            { t: 0, s: [76, 76, 100], ...EASE_IN_OUT },
            { t: 75, s: [128, 128, 100], ...EASE_IN_OUT },
            { t: 120, s: [76, 76, 100] },
          ],
        },
      },
      shapes: [
        {
          ty: 'gr',
          it: [
            { ty: 'rc', d: 1, s: { a: 0, k: [74, 74] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 22 } },
            { ty: 'st', c: { a: 0, k: [0.29, 0.427, 0.133, 1] }, o: { a: 0, k: 100 }, w: { a: 0, k: 3 }, lc: 2, lj: 2 },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
          ],
        },
      ],
      ip: 0,
      op: 120,
      st: 0,
    },
    {
      ddd: 0,
      ind: 2,
      ty: 4,
      nm: 'InnerRing',
      sr: 1,
      ks: {
        o: {
          a: 1,
          k: [
            { t: 0, s: [45], ...EASE_IN_OUT },
            { t: 90, s: [0], ...EASE_IN_OUT },
            { t: 120, s: [0] },
          ],
        },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [60, 60, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: {
          a: 1,
          k: [
            { t: 15, s: [76, 76, 100], ...EASE_IN_OUT },
            { t: 95, s: [122, 122, 100], ...EASE_IN_OUT },
            { t: 120, s: [76, 76, 100] },
          ],
        },
      },
      shapes: [
        {
          ty: 'gr',
          it: [
            { ty: 'rc', d: 1, s: { a: 0, k: [74, 74] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 22 } },
            { ty: 'st', c: { a: 0, k: [0.816, 0.91, 0.698, 1] }, o: { a: 0, k: 100 }, w: { a: 0, k: 4 }, lc: 2, lj: 2 },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
          ],
        },
      ],
      ip: 0,
      op: 120,
      st: 0,
    },
  ],
};

// 2. Empty Notes / Floating Notebook Sheets Animation
export const emptyNotesLottie = {
  v: '5.7.4',
  fr: 60,
  ip: 0,
  op: 150,
  w: 140,
  h: 140,
  nm: 'nivra-empty-notes',
  ddd: 0,
  assets: [],
  layers: [
    // Soft ambient circle
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: 'GlowCircle',
      sr: 1,
      ks: {
        o: { a: 0, k: 40 },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [70, 72, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: {
          a: 1,
          k: [
            { t: 0, s: [94, 94, 100], ...EASE_IN_OUT },
            { t: 75, s: [104, 104, 100], ...EASE_IN_OUT },
            { t: 150, s: [94, 94, 100] },
          ],
        },
      },
      shapes: [
        {
          ty: 'gr',
          it: [
            { ty: 'el', d: 1, s: { a: 0, k: [108, 108] }, p: { a: 0, k: [0, 0] } },
            { ty: 'fl', c: { a: 0, k: [0.816, 0.91, 0.698, 1] }, o: { a: 0, k: 100 } },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
          ],
        },
      ],
      ip: 0,
      op: 150,
      st: 0,
    },
    // Back sheet
    {
      ddd: 0,
      ind: 2,
      ty: 4,
      nm: 'BackSheet',
      sr: 1,
      ks: {
        o: { a: 0, k: 80 },
        r: {
          a: 1,
          k: [
            { t: 0, s: [-8], ...EASE_IN_OUT },
            { t: 75, s: [-4], ...EASE_IN_OUT },
            { t: 150, s: [-8] },
          ],
        },
        p: { a: 0, k: [64, 72, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        {
          ty: 'gr',
          it: [
            { ty: 'rc', d: 1, s: { a: 0, k: [52, 66] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 10 } },
            { ty: 'fl', c: { a: 0, k: [0.816, 0.91, 0.698, 1] }, o: { a: 0, k: 100 } },
            { ty: 'st', c: { a: 0, k: [0.29, 0.427, 0.133, 1] }, o: { a: 0, k: 50 }, w: { a: 0, k: 2 }, lc: 2, lj: 2 },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
          ],
        },
      ],
      ip: 0,
      op: 150,
      st: 0,
    },
    // Front sheet floating
    {
      ddd: 0,
      ind: 3,
      ty: 4,
      nm: 'FrontSheet',
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: {
          a: 1,
          k: [
            { t: 0, s: [4], ...EASE_IN_OUT },
            { t: 75, s: [1], ...EASE_IN_OUT },
            { t: 150, s: [4] },
          ],
        },
        p: {
          a: 1,
          k: [
            { t: 0, s: [74, 70, 0], ...EASE_IN_OUT_2D },
            { t: 75, s: [74, 63, 0], ...EASE_IN_OUT_2D },
            { t: 150, s: [74, 70, 0] },
          ],
        },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        {
          ty: 'gr',
          it: [
            { ty: 'rc', d: 1, s: { a: 0, k: [54, 68] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 10 } },
            { ty: 'fl', c: { a: 0, k: [0.98, 0.98, 0.96, 1] }, o: { a: 0, k: 100 } },
            { ty: 'st', c: { a: 0, k: [0.29, 0.427, 0.133, 1] }, o: { a: 0, k: 100 }, w: { a: 0, k: 2.5 }, lc: 2, lj: 2 },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
          ],
        },
        // Three note lines
        {
          ty: 'gr',
          it: [
            { ty: 'rc', d: 1, s: { a: 0, k: [32, 3.5] }, p: { a: 0, k: [0, -14] }, r: { a: 0, k: 2 } },
            { ty: 'fl', c: { a: 0, k: [0.29, 0.427, 0.133, 1] }, o: { a: 0, k: 90 } },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
          ],
        },
        {
          ty: 'gr',
          it: [
            { ty: 'rc', d: 1, s: { a: 0, k: [28, 3] }, p: { a: 0, k: [2, -2] }, r: { a: 0, k: 1.5 } },
            { ty: 'fl', c: { a: 0, k: [0.545, 0.408, 0.078, 1] }, o: { a: 0, k: 50 } },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
          ],
        },
        {
          ty: 'gr',
          it: [
            { ty: 'rc', d: 1, s: { a: 0, k: [22, 3] }, p: { a: 0, k: [5, 10] }, r: { a: 0, k: 1.5 } },
            { ty: 'fl', c: { a: 0, k: [0.29, 0.427, 0.133, 1] }, o: { a: 0, k: 45 } },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
          ],
        },
      ],
      ip: 0,
      op: 150,
      st: 0,
    },
    // Floating golden spark star
    {
      ddd: 0,
      ind: 4,
      ty: 4,
      nm: 'SparkStar',
      sr: 1,
      ks: {
        o: {
          a: 1,
          k: [
            { t: 0, s: [40], ...EASE_IN_OUT },
            { t: 75, s: [100], ...EASE_IN_OUT },
            { t: 150, s: [40] },
          ],
        },
        r: {
          a: 1,
          k: [
            { t: 0, s: [0], ...EASE_IN_OUT },
            { t: 150, s: [180] },
          ],
        },
        p: { a: 0, k: [106, 36, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: {
          a: 1,
          k: [
            { t: 0, s: [75, 75, 100], ...EASE_IN_OUT },
            { t: 75, s: [115, 115, 100], ...EASE_IN_OUT },
            { t: 150, s: [75, 75, 100] },
          ],
        },
      },
      shapes: [
        {
          ty: 'gr',
          it: [
            {
              ty: 'sr',
              sy: 1,
              d: 1,
              pt: { a: 0, k: 4 },
              p: { a: 0, k: [0, 0] },
              r: { a: 0, k: 0 },
              ir: { a: 0, k: 4 },
              is: { a: 0, k: 0 },
              or: { a: 0, k: 10 },
              os: { a: 0, k: 0 },
            },
            { ty: 'fl', c: { a: 0, k: [1, 0.878, 0.525, 1] }, o: { a: 0, k: 100 } },
            { ty: 'st', c: { a: 0, k: [0.545, 0.408, 0.078, 1] }, o: { a: 0, k: 100 }, w: { a: 0, k: 1.5 }, lc: 2, lj: 2 },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
          ],
        },
      ],
      ip: 0,
      op: 150,
      st: 0,
    },
  ],
};

// 3. Success Checkmark Draw Animation (One-shot or celebratory)
export const successCheckLottie = {
  v: '5.7.4',
  fr: 60,
  ip: 0,
  op: 60,
  w: 64,
  h: 64,
  nm: 'nivra-success-check',
  ddd: 0,
  assets: [],
  layers: [
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: 'CircleBg',
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [32, 32, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: {
          a: 1,
          k: [
            { t: 0, s: [30, 30, 100], ...EASE_IN_OUT },
            { t: 22, s: [110, 110, 100], ...EASE_IN_OUT },
            { t: 36, s: [100, 100, 100] },
          ],
        },
      },
      shapes: [
        {
          ty: 'gr',
          it: [
            { ty: 'el', d: 1, s: { a: 0, k: [52, 52] }, p: { a: 0, k: [0, 0] } },
            { ty: 'fl', c: { a: 0, k: [0.816, 0.91, 0.698, 1] }, o: { a: 0, k: 100 } },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
          ],
        },
      ],
      ip: 0,
      op: 60,
      st: 0,
    },
    {
      ddd: 0,
      ind: 2,
      ty: 4,
      nm: 'CheckStroke',
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [32, 32, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        {
          ty: 'gr',
          it: [
            {
              ty: 'sh',
              d: 1,
              ks: {
                a: 0,
                k: {
                  c: false,
                  v: [[-11, 1], [-3, 9], [12, -8]],
                  i: [[0, 0], [0, 0], [0, 0]],
                  o: [[0, 0], [0, 0], [0, 0]],
                },
              },
            },
            { ty: 'st', c: { a: 0, k: [0.102, 0.216, 0, 1] }, o: { a: 0, k: 100 }, w: { a: 0, k: 4.5 }, lc: 2, lj: 2 },
            {
              ty: 'tm',
              s: { a: 0, k: 0 },
              e: {
                a: 1,
                k: [
                  { t: 10, s: [0], ...EASE_IN_OUT },
                  { t: 38, s: [100] },
                ],
              },
              o: { a: 0, k: 0 },
              m: 1,
            },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
          ],
        },
      ],
      ip: 0,
      op: 60,
      st: 0,
    },
  ],
};

// 4. Golden Study Star Sparkle (Exam Mode & Important Notes)
export const goldenStarLottie = {
  v: '5.7.4',
  fr: 60,
  ip: 0,
  op: 120,
  w: 48,
  h: 48,
  nm: 'nivra-golden-star',
  ddd: 0,
  assets: [],
  layers: [
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: 'Star',
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: {
          a: 1,
          k: [
            { t: 0, s: [-6], ...EASE_IN_OUT },
            { t: 60, s: [6], ...EASE_IN_OUT },
            { t: 120, s: [-6] },
          ],
        },
        p: { a: 0, k: [24, 24, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: {
          a: 1,
          k: [
            { t: 0, s: [92, 92, 100], ...EASE_IN_OUT },
            { t: 60, s: [108, 108, 100], ...EASE_IN_OUT },
            { t: 120, s: [92, 92, 100] },
          ],
        },
      },
      shapes: [
        {
          ty: 'gr',
          it: [
            {
              ty: 'sr',
              sy: 1,
              d: 1,
              pt: { a: 0, k: 5 },
              p: { a: 0, k: [0, 0] },
              r: { a: 0, k: 0 },
              ir: { a: 0, k: 7 },
              is: { a: 0, k: 0 },
              or: { a: 0, k: 15 },
              os: { a: 0, k: 0 },
            },
            { ty: 'fl', c: { a: 0, k: [1, 0.878, 0.525, 1] }, o: { a: 0, k: 100 } },
            { ty: 'st', c: { a: 0, k: [0.545, 0.408, 0.078, 1] }, o: { a: 0, k: 100 }, w: { a: 0, k: 2 }, lc: 2, lj: 2 },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
          ],
        },
      ],
      ip: 0,
      op: 120,
      st: 0,
    },
  ],
};
