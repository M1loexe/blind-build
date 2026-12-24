// The whole car as numbers. A correction should change a value here, not the code in car.js.
// Metres. x = forward, y = up, z = right. The origin sits on the ground, midway between the axles.

export const SPEC = {
  length: 5.484,
  width: 1.921,
  height: 1.510,
  wheelbase: 3.396,
  frontOverhang: 0.885,
  tyreRadius: 0.3685,
  tyreWidth: 0.255,
  rimRadius: 0.283,
  spokes: 20,
  grilleVanes: 25,
  starsPerTailLight: 3,
  starsPerHeadLight: 2,
  plate: 'S 680',
};

export const FRONT_AXLE = SPEC.wheelbase / 2;
export const REAR_AXLE = -SPEC.wheelbase / 2;
export const NOSE = FRONT_AXLE + SPEC.frontOverhang;
export const TAIL = NOSE - SPEC.length;

// Curves along the car, tail to nose: [x, value].
export const CURVES = {
  // height of the centre line: bumper, boot, rear glass, roof, windscreen, bonnet
  top: [[TAIL, 0.985], [-2.86, 1.035], [-2.72, 1.062], [-2.40, 1.085], [-2.22, 1.115], [-1.95, 1.262], [-1.66, 1.398], [-1.40, 1.462], [-1.05, 1.497],
    [-0.60, 1.510], [-0.20, 1.492], [0.10, 1.440], [0.45, 1.278], [0.80, 1.088], [0.98, 1.012], [1.20, 0.992], [1.70, 0.952], [2.15, 0.893], [2.42, 0.838], [2.53, 0.800], [NOSE, 0.745]],
  // height of the shoulder: bottom edge of the side glass, then the wing crest
  belt: [[TAIL, 0.900], [-2.80, 0.955], [-2.40, 0.990], [-1.90, 1.004], [-1.0, 0.992], [0.0, 0.980], [0.90, 0.962], [1.30, 0.936], [1.75, 0.900], [2.15, 0.848], [2.42, 0.790], [NOSE, 0.710]],
  // half width at the widest line
  half: [[TAIL, 0.905], [-2.45, 0.930], [-1.80, 0.955], [-1.0, 0.9605], [0.2, 0.9605], [1.2, 0.957], [1.75, 0.953], [2.15, 0.938], [NOSE, 0.915]],
  // half width where the side turns into the roof, the glass or the bonnet
  rail: [[TAIL, 0.700], [-2.50, 0.760], [-2.22, 0.735], [-1.95, 0.672], [-1.60, 0.612], [-1.0, 0.606], [-0.4, 0.610], [0.10, 0.628], [0.50, 0.690], [0.98, 0.785], [1.30, 0.760], [1.80, 0.700], [2.30, 0.620], [NOSE, 0.560]],
  // how far that line sits below the centre line
  crown: [[TAIL, 0.030], [-2.40, 0.026], [-2.15, 0.040], [-1.70, 0.072], [-1.0, 0.082], [-0.2, 0.080], [0.10, 0.074], [0.60, 0.052], [0.98, 0.036], [1.60, 0.034], [NOSE, 0.030]],
  // underside
  floor: [[TAIL, 0.270], [-2.70, 0.205], [-2.20, 0.165], [1.90, 0.150], [2.40, 0.165], [NOSE, 0.200]],
};
