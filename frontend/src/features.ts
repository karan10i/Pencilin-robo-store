// Parts of the client area that are built but not offered yet. Set one to true to show it.
// Customers can only upload the types in ALLOWED_TYPES in backend/app/core/config.py, so add those too.
export const features = {
  photos: false,
  notes: false,
  audio: false,
  videos: false,
  ask: false,
};

/** False while customers have only documents: then "Documents" would be the same list as "All files". */
export const manyKinds = features.photos || features.notes || features.audio || features.videos;
