// Original review prompts for the introductory linear algebra sequence.
const prompts = {
  fNk_zzaMoSs: [
    "What do the two components of a plane vector describe?",
    "A vector describes displacement. Its components specify how far to move horizontally and vertically, with signs indicating direction.",
  ],
  "k7RM-ot2NWY": [
    "When do two vectors span the entire plane?",
    "The vectors must be linearly independent. Scaling and adding two nonparallel vectors can reach any point in the plane.",
  ],
  kYB8IZa5AuE: [
    "What do the columns of a transformation matrix tell you?",
    "Each column is the image of one standard basis vector. Together these images determine the transformation.",
  ],
  XkY2DOUCWMU: [
    "In a product AB acting on a column vector, which transformation acts first?",
    "B acts first. Applying A to the result gives A(Bx), which is the same as (AB)x.",
  ],
  rHLEWRxRGiM: [
    "How many basis images describe a linear transformation from three dimensions to three dimensions?",
    "Three images are needed. Each basis vector maps to a three-dimensional column, giving a three by three matrix.",
  ],
  Ip3X9LOh2dk: [
    "How does the determinant describe area and orientation?",
    "The absolute value is the area scale factor. A negative determinant reverses orientation. A zero determinant collapses area to zero.",
  ],
};
export function promptFor(video) {
  if (video.note?.trim()) return ["What do you remember about " + video.title + "?", video.note.trim()];
  return prompts[video.videoId] || [];
}
export function searchText(video) {
  return [video.title, promptFor(video)[1]?.slice(0, 250)].filter(Boolean).join(" ");
}
