from io import BytesIO
import os
import uuid

from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, ValidationError


IMAGE_TYPES = {
    "image/jpeg": "JPEG",
    "image/png": "PNG",
    "image/webp": "WEBP",
}


async def read_validated_image(
    upload: UploadFile,
    *,
    max_size_bytes: int,
) -> tuple[bytes, str]:
    """Read an upload with a strict byte cap and verify its actual image format."""
    expected_format = IMAGE_TYPES.get(upload.content_type or "")
    if expected_format is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Format d'image non supporté (jpeg, png ou webp uniquement).",
        )

    contents = await upload.read(max_size_bytes + 1)
    if len(contents) > max_size_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"L'image dépasse la taille maximale de {max_size_bytes // (1024 * 1024)} Mo.",
        )

    try:
        with Image.open(BytesIO(contents)) as image:
            actual_format = image.format
            image.verify()
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Le fichier envoyé n'est pas une image valide.",
        ) from exc

    if actual_format != expected_format:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Le contenu du fichier ne correspond pas à son type d'image.",
        )

    return contents, {"JPEG": ".jpg", "PNG": ".png", "WEBP": ".webp"}[actual_format]


def store_image(contents: bytes, extension: str, upload_dir: str) -> tuple[str, str]:
    os.makedirs(upload_dir, exist_ok=True)
    filename = f"{uuid.uuid4().hex}{extension}"
    path = os.path.join(upload_dir, filename)
    with open(path, "xb") as image_file:
        image_file.write(contents)
    return f"/uploads/{os.path.basename(upload_dir)}/{filename}", path


def remove_stored_image(path: str | None) -> None:
    if path and os.path.isfile(path):
        os.remove(path)


def parse_activity_payload(payload: str, schema: type[BaseModel]) -> BaseModel:
    try:
        return schema.model_validate_json(payload)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=[error["msg"] for error in exc.errors()],
        ) from exc
