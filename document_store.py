import mimetypes
import os
import unicodedata
import zipfile
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from urllib.parse import quote


DEFAULT_DOCUMENTS_PATH = Path.home() / "Downloads" / "Для студенктов с KMS"
DOCUMENTS_PATH = Path(
    os.getenv("MAYAK_DOCUMENTS_PATH", str(DEFAULT_DOCUMENTS_PATH))
).expanduser().resolve()


@dataclass(frozen=True)
class DocumentLocation:
    path: Path
    member: str | None = None

    @property
    def filename(self) -> str:
        return Path(self.member).name if self.member else self.path.name

    @property
    def media_type(self) -> str:
        return mimetypes.guess_type(self.filename)[0] or "application/octet-stream"

    @property
    def is_archive_member(self) -> bool:
        return self.member is not None


def _document_key(value: str) -> str:
    filename = Path(value).name
    return unicodedata.normalize("NFC", filename).casefold()


@lru_cache(maxsize=1)
def _document_index() -> dict[str, DocumentLocation]:
    if not DOCUMENTS_PATH.is_dir():
        return {}

    index: dict[str, DocumentLocation] = {}

    # Распакованные документы имеют приоритет над копиями внутри ZIP.
    for path in DOCUMENTS_PATH.rglob("*"):
        if not path.is_file() or path.suffix.casefold() == ".zip":
            continue
        if path.name.startswith((".", "~$")):
            continue
        index.setdefault(_document_key(path.name), DocumentLocation(path=path))

    for archive_path in DOCUMENTS_PATH.rglob("*.zip"):
        try:
            with zipfile.ZipFile(archive_path) as archive:
                for info in archive.infolist():
                    if info.is_dir():
                        continue
                    filename = Path(info.filename).name
                    if filename.startswith((".", "~$")):
                        continue
                    index.setdefault(
                        _document_key(filename),
                        DocumentLocation(path=archive_path, member=info.filename),
                    )
        except (OSError, zipfile.BadZipFile):
            continue

    return index


def find_document(source: str) -> DocumentLocation | None:
    return _document_index().get(_document_key(source))


def document_url(source: str) -> str:
    if find_document(source) is None:
        return ""
    return f"/api/v1/documents/open?source={quote(source, safe='')}"


def iter_archive_document(location: DocumentLocation, chunk_size: int = 64 * 1024):
    if not location.member:
        return
    with zipfile.ZipFile(location.path) as archive:
        with archive.open(location.member) as document:
            while chunk := document.read(chunk_size):
                yield chunk
