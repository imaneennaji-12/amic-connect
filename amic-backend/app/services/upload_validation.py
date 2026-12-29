from io import BytesIO

from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError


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
