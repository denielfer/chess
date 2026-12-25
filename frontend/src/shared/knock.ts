// A chess piece put down on a board: "chess_move_on_alabaster.wav" by mh2o, public domain (CC0),
// https://freesound.org/s/351518/ - 16-bit samples, little-endian.
export const KNOCK_RATE = 8000;

const DATA =
  "GABBAPsA7f8SAfsAAQGoAL4AggDmADQBDAFWANsAqgAOAbcApwDgAPwAZgBKAFsAvgAgAbsA0QA6AQ8BNwLnA0kIZBDVG/oq8jjBQh9FlTvBHOvqCMiz" +
  "tt6qlrBgtkq22r7V0iX2hSTDUfBtx2w3WSw5vRXx85La7s9O0PbUN9em1RDZD+F/68v1Uv+EDM4XrB2WGnoTxw0dBm/8/PRy7wTs0eju4aXYpNT41tbg" +
  "DvSiCsEfbC38L/MrTCKxGCYUsAzy/wXvKNp6yYPAfMARzQLhNvbcCiAaVCG+JSgsvjEsNAE19DDyJd8XUAhm93/qf+LI2+HXjthU3Hvj2+zP+A8HTRX1" +
  "Ik8sry4rKRAcngwX/UDuF+M52kfTRM6qzSDUt9/48DoFkBcoJPgmgST7HPoP6gbNALr6IPjB9V/yl/Cw71rwE/UZ/SYFXgsbD/APIQ82DgsMNAiZA//9" +
  "h/gr89nsaujk5rHmxelj8Gz3w/7xBIYIGAwUD4oQsRFsEesODQphBDb/y/k19WDyf/EZ8qzyDvOu8870vfYZ+Vj7tf2W/5kAsAEkAkECQwKCAU4BxQCn" +
  "/1T/t/9ZAYADHgZpCRUM4A1QDpcNIwxrCd8EaP+y+o/1p/CP7Sbrj+oE7IXuQfOB+cD/8QVjCjgMYQ1BDZELjgkvBoACqv/3/ND6c/kq+W35xPk3+j/6" +
  "N/r4+Ur5hPjs9973OPgs+Wf6pPt6/cL/AgIYBBQGlAc1CNMHuwalBWgEUwNjAugADv/k/HP6w/dY9UfzfPF08LDv7e8o8cbyMPVW96r5Cvxm/qoB/QNo" +
  "BRoG9wXWBRoFlAREA9MAIv90/S/8tPtM/A7+RP8RAOz/s/6T/UD8DPs++vD5APob+qD6Z/vP/Aj/ZAGrA3UFWQa1Bg4HCAeTBv8F1gQYA1YBSgCg/37+" +
  "vf2K/WL97f0f/ykAHgEvAtQC5QLLAv8CRwPwAmoC3wEwAdQAvgA9ATECzQIGA+YCvQKNAjcC1wH9AAEABv8W/tT9oP3x/cv+k/4C/lX9e/yb/Lj8g/zk" +
  "/Fz9+v1B/yABHAMYBPIDywO5A1IDogKjAacAWv+2/az8zfsW+yD7dfvq+xD8l/vk+gv69fjj9173Kfct95L3DPhT+WH7Qv3Z/g4ALQH9ARACOAJcAkQC" +
  "jAKVAv4BVgGRAH7/Z/6B/XH8Xfu/+kr6Dvra+ZT55vk5+n/6NvvZ+6z8oP2j/tL/pwCJAXMCMgPNA8wDkQMsA6cCTgKiAfAAdwDm/xT/CP4r/X/8CvwH" +
  "/Dv8fPy2/K/8kfy+/B39Y/31/dH+e/9ZAGcB/wFPAoYCVQIDArYBIAFTAI//8v5p/uH9hP2G/dT9QP6R/kP+2P3e/fj9H/5Z/qr+9v7o/qb+u/4o/7L/" +
  "6P+q/2r/Af9Y/gH+tP1C/dz8Zfzm+4L7efun+wf8TPxW/MX8Vv2D/eT9Z/6v/hP/aP/s/6cAIQE2AVwBpAGLAcEBKgKPAsgCtQLGAo4C6QHbAcIBfQHG" +
  "AQMCGwJhAoACmwJVAtEBVgGCABsAX/92/xj/0P4=";

/** The recording, between -1 and 1. */
export function knock(): Float32Array {
  const bytes = Uint8Array.from(atob(DATA), (c) => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  return Float32Array.from({ length: bytes.length / 2 }, (_, i) => view.getInt16(i * 2, true) / 32768);
}
