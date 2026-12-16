"""Build the WordPress plugin for download without bundling tests or draft assets."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from build_policy import generate
generate()

root = Path(__file__).resolve().parent
plugin = root / "plugin" / "redaksi-id"
target = root / "dist" / "redaksi-id.zip"
with ZipFile(target, "w", compression=ZIP_DEFLATED) as archive:
    for path in sorted(plugin.rglob("*")):
        if path.is_file() and path.suffix in {".php", ".txt", ".pot", ".po", ".mo", ".js", ".css"}:
            archive.write(path, path.relative_to(plugin.parent))
with ZipFile(target) as archive:
    assert archive.testzip() is None and "redaksi-id/redaksi-id.php" in archive.namelist()
print(target.name, target.stat().st_size, "bytes")
