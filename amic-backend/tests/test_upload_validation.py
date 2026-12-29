import asyncio
from io import BytesIO

import pytest
from fastapi import HTTPException, UploadFile
from PIL import Image

from app.services.upload_validation import read_validated_image


def _png_bytes() -> bytes:
    buffer = BytesIO()
    Image.new("RGB", (2, 2), color="red").save(buffer, format="PNG")
    return buffer.getvalue()


def _upload(content: bytes, content_type: str) -> UploadFile:
    return UploadFile(
        file=BytesIO(content),
        filename="client-name-is-not-used.bin",
        headers={"content-type": content_type},
    )


def test_accepts_real_png_and_uses_detected_extension():
    data = _png_bytes()
    result, extension = asyncio.run(
        read_validated_image(_upload(data, "image/png"), max_size_bytes=1024)
    )

    assert result == data
    assert extension == ".png"


def test_rejects_content_type_spoofing():
    with pytest.raises(HTTPException) as error:
        asyncio.run(
            read_validated_image(_upload(b"not an image", "image/png"), max_size_bytes=1024)
        )

    assert error.value.status_code == 400


def test_rejects_actual_format_that_differs_from_declared_type():
    with pytest.raises(HTTPException) as error:
        asyncio.run(
            read_validated_image(_upload(_png_bytes(), "image/jpeg"), max_size_bytes=1024)
        )

    assert error.value.status_code == 400
    assert "ne correspond pas" in error.value.detail


def test_rejects_file_over_limit_without_reading_the_rest():
    upload = _upload(b"x" * 100, "image/png")

    with pytest.raises(HTTPException) as error:
        asyncio.run(read_validated_image(upload, max_size_bytes=10))

    assert error.value.status_code == 400
    assert upload.file.tell() == 11
