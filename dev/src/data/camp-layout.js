// CAMP-VISUAL-R1: one continuous world. Shared presentation coordinates only.
// Native rail range/camera/terrain and all game progression remain unchanged.
const CAMP_LAYOUT = {
  legend:   { x: -12.6, z: -1.7,  labelZ: -1.7, labelY: -.55, zone: 0, fx: 22, fy: 73, hitW: 1.65, hitH: 2.7 },
  trials:   { x: -9.2,  z: -.25, labelZ: -.25, labelY: -.55, zone: 0, fx: 50, fy: 78, hitW: 2.6,  hitH: 1.65 },
  raid:     { x: -5.7,  z: -1.25,labelZ: -1.25,labelY: -.55, zone: 0, fx: 79, fy: 74, hitW: 1.8,  hitH: 1.9, modelScale: .86 },
  squad:    { x: 0,     z: 1.3,  labelZ: 2.65, zone: 1, fx: 50, fy: 91, hitW: 0,    hitH: 0 },
  camp:     { x: 4.55,  z: .3,   labelZ: .3,   labelY: -1.05,zone: 1, fx: 86, fy: 77, hitW: 1.95, hitH: 1.2 },
  conq:     { x: 7.8,   z: -1.5, labelZ: -1.5, labelY: -.55, zone: 2, fx: 26, fy: 74, hitW: 1.9,  hitH: 2.5 },
  shop:     { x: 10.5,  z: -1.8, labelZ: -1.8, labelY: -.6,  zone: 2, fx: 54, fy: 76, hitW: 2.5,  hitH: 2.25 },
  recycler: { x: 13.1,  z: -1.8, labelZ: -1.8, labelY: -.6,  zone: 2, fx: 82, fy: 74, hitW: 1.85, hitH: 1.9 },
};
// Leader forward, companions in a shallow arc. Existing hero models/rigs.
const CAMP_SQUAD_SLOTS = [[0, 1.15], [-1.4, .85], [1.4, .85], [-2.7, .55], [2.7, .55]];

export { CAMP_LAYOUT, CAMP_SQUAD_SLOTS };
