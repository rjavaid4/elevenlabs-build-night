// Circuit de Spa-Francorchamps (Belgian Grand Prix), in race direction from the start line.
// Shape from the open f1-circuits GeoJSON dataset (github.com/bacinger/f1-circuits, be-1925),
// resampled every ~110 m and scaled to game pixels.
export const SPA_LENGTH_M = 6986;

export const SPA_CONTROL = [
  [894, 596], [809, 448], [724, 300], [841, 303], [993, 381], [1130, 482], [1246, 606], [1356, 736],
  [1466, 867], [1600, 970], [1661, 1125], [1729, 1279], [1820, 1423], [1910, 1568], [1968, 1728], [2015, 1892],
  [2062, 2056], [2109, 2219], [2157, 2383], [2204, 2547], [2251, 2711], [2232, 2863], [2194, 3011], [2190, 3172],
  [2051, 3271], [1911, 3368], [1766, 3455], [1700, 3336], [1839, 3240], [1909, 3107], [1854, 2946], [1815, 2780],
  [1783, 2613], [1754, 2445], [1636, 2335], [1467, 2334], [1333, 2433], [1265, 2589], [1202, 2747], [1138, 2905],
  [1004, 2986], [846, 2935], [730, 3050], [638, 3194], [504, 3255], [366, 3154], [300, 3007], [357, 2847],
  [456, 2708], [576, 2588], [719, 2495], [870, 2416], [1013, 2325], [1115, 2190], [1186, 2035], [1232, 1873],
  [1178, 1712], [1117, 1552], [1074, 1388], [1058, 1218], [1072, 1061], [1108, 967], [1021, 820], [937, 672],
];

// Corner names by distance from the start line (meters), for the commentator.
const CORNERS = [
  [120, "the start-finish straight"], [420, "La Source"], [800, "the plunge down to Eau Rouge"],
  [1150, "Eau Rouge and Raidillon"], [2350, "the Kemmel Straight"], [2650, "Les Combes"], [2780, "Malmedy"],
  [3100, "Bruxelles"], [3500, "the run down to Pouhon"], [4100, "Pouhon"], [4600, "Les Fagnes"],
  [4800, "Campus"], [5150, "Stavelot"], [5750, "Paul Frere"], [6300, "Blanchimont"],
  [6600, "the run to the Bus Stop"], [6850, "the Bus Stop chicane"],
];

export function spaCorner(fraction) {
  const m = fraction * SPA_LENGTH_M;
  for (const [end, name] of CORNERS) if (m < end) return name;
  return "the start-finish straight";
}
