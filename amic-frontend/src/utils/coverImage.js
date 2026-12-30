const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export function validateCoverImage(file, required = true) {
  if (!file) return required ? "Ajoute une image de couverture." : "";
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return "Choisis une image JPG, PNG ou WEBP.";
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return "L’image de couverture ne doit pas dépasser 5 Mo.";
  }
  return "";
}

export function createActivityFormData(payload, imageFile) {
  const formData = new FormData();
  formData.append("payload", JSON.stringify(payload));
  formData.append("file", imageFile);
  return formData;
}
