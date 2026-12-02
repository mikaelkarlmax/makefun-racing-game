// Ember Coast GP — shared tuning numbers for the whole game.
// One place for every magic number so balancing stays sane.
export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 800,
  lapsToWin: 3,
  carCount: 6,
  trackWidth: 116,
  bridgeWidth: 74,
  // px per second at full throttle, per car model
  topSpeed: { comet: 730, falcon: 680, turtle: 620 },
  accel: { comet: 380, falcon: 430, turtle: 500 },
  grip: { comet: 2.35, falcon: 2.9, turtle: 3.5 },
  // off-track / kerb penalties
  offTrackMaxFactor: 0.52,
  offTrackAccelFactor: 0.55,
  boostPadSpeed: 260,
  boostPadLength: 150,
  // drift (handbrake) feel
  driftGripFactor: 0.42,
  driftTurnBoost: 1.55,
  // camera
  cameraZoom: 0.78,
  cameraLookAhead: 90,
  // race clock
  countdownMs: 3000,
};

// The three player cars. Same keys as CONFIG.topSpeed etc.
export const CAR_MODELS = [
  {
    id: 'comet',
    name: 'COMET',
    tagline: 'Top speed tinggi, grip rendah — buat yang berani.',
    color: '#e8442e',
    accent: '#ffd23e',
    number: 7,
  },
  {
    id: 'falcon',
    name: 'FALCON',
    tagline: 'Seimbang di semua tikungan. Pilihan aman.',
    color: '#2e7de8',
    accent: '#ffffff',
    number: 11,
  },
  {
    id: 'turtle',
    name: 'TURTLE',
    tagline: 'Grip kuat, akselerasi cepat, top speed rendah.',
    color: '#2fae5f',
    accent: '#ffe9a8',
    number: 23,
  },
];

export const AI_NAMES = ['VEX', 'NOVA', 'ORIN', 'KAI', 'MIRA'];
export const AI_COLORS = ['#f2a007', '#8e44ad', '#e87ea1', '#19b5c9', '#c9c9c9'];
