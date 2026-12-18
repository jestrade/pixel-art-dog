import malinoisUrl from '../assets/models/malinois.glb?url'
import shibaUrl from '../assets/models/shiba.glb?url'

/**
 * The breeds of the 3D version, one scanned or sculpted model each. Entries are plain data:
 *   height     scene units from the floor to the top of the standing dog
 *   turn       rotation that makes the model look along +x
 *   idle, sit  clip names. Without a `sit` clip, `squat` describes the pose in radians: body tilt, hock and tail
 *   bones      names in the file. `body` carries the whole skeleton; each leg is [upper, middle, wrist or hock]
 *   collar     position from the neck bone (0) to the head bone (1) or beyond it, tilt in radians,
 *              and how far from the neck bones the skin can be (share of the height)
 *   bark       how far the jaw and the head turn, in radians
 */
export const DOG_BREEDS = [
  {
    id: 'shiba',
    label: 'Shiba Inu',
    url: shibaUrl,
    height: 1.25,
    turn: Math.PI / 2,
    idle: 'standing',
    sit: 'sitting',
    bones: {
      body: 'COG_jnt.5_5',
      neck: 'neck_base_jnt.38_38',
      head: 'head_jnt.40_40',
      jaw: 'jaw_jnt.41_41',
      tail: ['tail_1_jnt.7_7', 'tail_2_jnt.8_8', 'tail_3_jnt.9_9'],
      frontLeft: ['L_shoulder_jnt.105_105', 'L_elbow_jnt.106_106', 'L_wrist_jnt.107_107'],
      frontRight: ['R_shoulder_jnt.115_115', 'R_elbow_jnt.116_116', 'R_wrist_jnt.117_117'],
      hindLeft: ['L_hip_jnt.24_24', 'L_knee_jnt.25_25', 'L_ankle_jnt.26_26'],
      hindRight: ['R_hip_jnt.14_14', 'R_knee_jnt.15_15', 'R_ankle_jnt.16_16'],
    },
    collar: { along: 0.45, tilt: 0.75, reach: 0.27 },
    bark: { jaw: 0.35, head: 0.3 },
  },
  {
    id: 'malinois',
    label: 'Belgian Malinois',
    url: malinoisUrl,
    height: 1.55,
    turn: Math.PI,
    idle: 'metarig|metarig.001Action',
    bones: {
      body: 'spine.004_01',
      neck: 'spine.009_010',
      head: 'spine.011_011',
      jaw: 'jaw_012',
      tail: ['spine.002_03', 'spine.001_04', 'spine_05'],
      frontLeft: ['front_thigh.L_017', 'front_shin.L_018', 'front_foot.L_019'],
      frontRight: ['front_thigh.R_022', 'front_shin.R_023', 'front_foot.R_024'],
      hindLeft: ['thigh.L_030', 'shin.L_031', 'foot.L_032'],
      hindRight: ['thigh.R_034', 'shin.R_035', 'foot.R_036'],
    },
    collar: { along: 1.9, tilt: 1.05, reach: 0.2 },
    squat: { tilt: 0.78, hock: 0.75, tail: -0.3 },
    bark: { jaw: 0.3, head: 0.3 },
  },
]

/** Breed each dog starts with in the 3D version, by dog id. */
export const DEFAULT_DOG_BREEDS = ['shiba', 'malinois', 'shiba', 'malinois', 'malinois']
