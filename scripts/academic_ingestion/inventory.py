"""Read-only source discovery and durable, local JSON artifacts."""

from __future__ import annotations

import csv
import hashlib
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

FORMATS = {
    ".pdf": "pdf",
    ".docx": "docx",
    ".odt": "odt",
    ".png": "scan",
    ".jpg": "scan",
    ".jpeg": "scan",
    ".tif": "scan",
    ".tiff": "scan",
    ".bmp": "scan",
    ".webp": "scan",
    ".doc": "legacy_word",
    ".ppt": "presentation",
    ".pptx": "presentation",
    ".odp": "presentation",
    ".xlsx": "spreadsheet",
    ".xls": "spreadsheet",
    ".ods": "spreadsheet",
    ".py": "generator",
    ".txt": "text",
    ".mp4": "video",
    ".mkv": "video",
    ".m4v": "video",
    ".mov": "video",
    ".avi": "video",
    ".webm": "video",
    ".zip": "archive",
}
EXTRACTABLE = {"pdf", "docx", "odt", "scan", "text"}


def digest(path: Path) -> str:
    with path.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest()


def source_digest(path: Path, timeout: int | None) -> str:
    if timeout is None:
        return digest(path)
    # Some filesystem filters can block a file open indefinitely. Keep the
    # timeout outside the process performing the read so inventory can continue.
    try:
        result = subprocess.run(
            [
                getattr(sys, "_base_executable", sys.executable),
                "-c",
                (
                    "import hashlib, sys\nwith open(sys.argv[1], 'rb') as source:\n"
                    "    print(hashlib.file_digest(source, 'sha256').hexdigest())"
                ),
                str(path),
            ],
            capture_output=True,
            text=True,
            timeout=timeout,
            check=True,
        )
    except subprocess.TimeoutExpired as error:
        raise OSError(f"Source read timed out after {timeout} seconds") from error
    except subprocess.CalledProcessError as error:
        reason = error.stderr.strip().splitlines()
        raise OSError(reason[-1] if reason else "Unable to read source") from error
    return result.stdout.strip()


def read_json(path: Path) -> Any:
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def write_bytes(path: Path, payload: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary = tempfile.mkstemp(dir=path.parent)
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(payload)
        os.replace(temporary, path)
    finally:
        Path(temporary).unlink(missing_ok=True)


def write_json(path: Path, payload: Any) -> None:
    write_bytes(
        path,
        (
            json.dumps(payload, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
        ).encode("utf-8"),
    )


def legacy_inventory(paths: list[Path]) -> dict[tuple[str, int], list[str]]:
    indexed: dict[tuple[str, int], list[str]] = {}
    for path in paths:
        with path.open(encoding="utf-8-sig", newline="") as handle:
            for row in csv.DictReader(handle):
                parts = row["FullName"].replace("\\", "/").split("/")
                for index, part in enumerate(parts):
                    if part.lower() in {"grade 8", "grade 9"}:
                        key = ("/".join(parts[index:]).lower(), int(row["Length"]))
                        indexed.setdefault(key, []).append(path.name)
                        break
    return indexed


def inventory(
    roots: list[Path],
    previous: dict,
    legacy: list[Path],
    *,
    hash_timeout: int | None = None,
) -> dict:
    indexed = legacy_inventory(legacy)
    prior = {
        (entry["root"], entry["path"]): entry for entry in previous.get("files", [])
    }
    entries: list[dict] = []
    errors: list[str] = []
    unique: dict[str, dict] = {}
    for root in roots:
        if not root.is_dir():
            raise ValueError(f"Source directory does not exist: {root}")
        for directory, dirs, files in os.walk(
            root, onerror=lambda error: errors.append(str(error))
        ):
            dirs[:] = sorted(name for name in dirs if not linked(Path(directory, name)))
            for name in sorted(files):
                path = Path(directory, name)
                relative = path.relative_to(root).as_posix()
                path_key = (str(root), relative)
                kind = FORMATS.get(path.suffix.lower(), "other")
                old = prior.get(path_key, {})
                entry: dict = {"root": str(root), "path": relative, "format": kind}
                if linked(path):
                    entries.append(entry | {"status": "external_link_skipped"})
                    continue
                try:
                    stat = path.stat()
                    unchanged = all(
                        old.get(key) == value
                        for key, value in (
                            ("bytes", stat.st_size),
                            ("mtime_ns", stat.st_mtime_ns),
                            ("ctime_ns", stat.st_ctime_ns),
                        )
                    )
                    sha = old.get("sha256") if unchanged else None
                    sha = sha or source_digest(path, hash_timeout)
                    current = path.stat()
                    if (stat.st_size, stat.st_mtime_ns, stat.st_ctime_ns) != (
                        current.st_size,
                        current.st_mtime_ns,
                        current.st_ctime_ns,
                    ):
                        raise OSError("File changed during inventory")
                    legacy_key = f"{root.name}/{relative}".lower(), stat.st_size
                    entry.update(
                        bytes=stat.st_size,
                        mtime_ns=stat.st_mtime_ns,
                        ctime_ns=stat.st_ctime_ns,
                        sha256=sha,
                        legacy_inventories=sorted(set(indexed.get(legacy_key, []))),
                        status="pending" if kind in EXTRACTABLE else "inventoried_only",
                    )
                    if unchanged:
                        for key in ("classification", "status", "processing"):
                            if key in old:
                                entry[key] = old[key]
                    if sha in unique:
                        entry["duplicate_of"] = {
                            key: unique[sha][key] for key in ("root", "path")
                        }
                    else:
                        unique[sha] = entry
                except OSError as error:
                    entry.update(status="inventory_error", error=str(error))
                entries.append(entry)
    return {
        "schema_version": 1,
        "roots": [str(root) for root in roots],
        "files": entries,
        "discovery_errors": errors,
    }


def linked(path: Path) -> bool:
    return path.is_symlink() or getattr(path, "is_junction", lambda: False)()
