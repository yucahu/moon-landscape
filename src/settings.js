// Everything you would change to restyle the scene lives here.

export const look = {
  sunAltitude: 14,        // degrees above the horizon; lower = longer shadows
  sunAzimuth: 112,        // degrees clockwise from north
  sunColor: '#fff6e8',
  sunStrength: 5.2,
  shadowFill: '#8fa3bd',  // faint light that keeps shadows from going fully black
  shadowFillStrength: 0.13,
  ground: '#a39e96',
  rock: '#aaa49b',
  sky: '#000000',
  stars: 500,             // 0 for a pure black sky, as in real Apollo photos
  earthSize: 3.2,         // radius in degrees (the real one is about 1)
  fieldOfView: 62,
};

export const map = {
  // Low ground to high ground
  tints: ['#5f93a3', '#9dbd9c', '#ece0a8', '#e5ad78', '#c56f58'],
  ink: '#43291f',
  you: '#c8102e',
  contourEvery: 5,        // metres
};

export const world = {
  seed: 1969,
  hillHeight: 30,         // metres, for the rolling ground everywhere
  rockCount: 2200,
  // Where you begin, and the compass direction you face
  start: { x: 16, z: 31, facing: -9 },
  rover: { x: 22.5, z: 18, facing: -25 },
  // Settlements. The ground is levelled for `flat` metres around the middle.
  // Who lives there is in people.js, what it looks like is in sites.js.
  sites: [
    { id: 'tether',    name: 'Tether Head',       short: 'Tether',    x: 30,   z: -270, flat: 24 },
    { id: 'dig',       name: 'The Dig',           short: 'Dig',       x: 285,  z: -285, flat: 18 },
    { id: 'catapult',  name: 'The Catapult',      short: 'Catapult',  x: 345,  z: 90,   flat: 17 },
    { id: 'forest',    name: 'The Last Forest',   short: 'Forest',    x: -270, z: 120,  flat: 27 },
    { id: 'columbiad', name: 'Columbiad Landing', short: 'Columbiad', x: -290, z: -265, flat: 17 },
  ],
  // Named hills: x is east, z is south, all in metres from the lander
  hills: [
    { name: 'North Dome', x: 30,   z: -270, r: 105, height: 62 },
    { name: 'Old Baldy',  x: -330, z: -110, r: 95,  height: 48 },
    { name: 'Shoulder',   x: 370,  z: 60,   r: 110, height: 54 },
    { name: 'Twins',      x: -90,  z: 330,  r: 80,  height: 40 },
  ],
  // Named craters, placed the same way: r is the radius
  craters: [
    { name: 'Kettle',   x: -62,  z: -105, r: 46 },
    { name: 'Ninepin',  x: 165,  z: -60,  r: 32 },
    { name: 'Long Tom', x: -270, z: 120,  r: 78 },
    { name: 'Pillbox',  x: 80,   z: 235,  r: 40 },
    { name: 'Saddle',   x: 290,  z: -290, r: 92 },
    { name: 'Drum',     x: -190, z: -350, r: 58 },
  ],
};
