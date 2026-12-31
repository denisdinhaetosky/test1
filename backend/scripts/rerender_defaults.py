"""Move rasters uploaded before CR-12 to the new default render rule (render version 2).

Run inside the backend container. The default is a dry run that only prints what would change:

    docker compose run --rm backend python -m scripts.rerender_defaults
    docker compose run --rm backend python -m scripts.rerender_defaults --apply

For every raster whose ``render.version`` is below 2, ``--apply``:

1. copies ``metadata.json`` to ``metadata.v1.json`` and ``thumbnail.png`` to ``thumbnail.v1.png`` (a backup that
   already exists is kept, so a second run never replaces the original with a newer file);
2. chooses the default bands with the same rule as an upload (spec CR-12 §4) and builds the thumbnail again;
3. writes the thumbnail and then ``metadata.json`` atomically, with ``render.version`` 2, ``render.source``,
   ``thumbnailUrl`` with ``?v=2``, the new thumbnail size and, for rasters shown on the map, the map render version.

A raster that cannot be read is reported and skipped; the others are still processed and the exit code is 1.
Rasters already at version 2 are skipped, so the command can be run again safely. Old cache folders
(``cache/tiles/v1``, ``cache/map-tiles/r1-*``) are left in place and can be deleted by hand.
Rollback: copy ``metadata.v1.json`` over ``metadata.json`` and ``thumbnail.v1.png`` over ``thumbnail.png``.
"""

import argparse
import logging
import shutil
import sys
from dataclasses import dataclass, field
from typing import Any

from app.config import Settings, get_settings
from app.services.geo import map_render_version
from app.services.raster import RenderSpec, choose_render, open_raster
from app.services.render import RENDER_VERSION
from app.services.storage import Storage, write_bytes_atomic
from app.services.thumbnail import Thumbnail, build_thumbnail

logger = logging.getLogger("app")


@dataclass
class Summary:
    updated: int = 0  # rasters written (or that would be written in a dry run)
    skipped: int = 0  # already at the current version
    failed: list[str] = field(default_factory=list)  # raster ids


def _describe(mode: str, bands: list[int], source: str | None) -> str:
    text = f"{mode} {','.join(str(band) for band in bands)}"
    return f"{text} ({source})" if source else text


def _before(metadata: dict[str, Any]) -> tuple[str, list[int], str | None]:
    render = metadata.get("render", {})
    return render.get("mode", "?"), render.get("bands", []), render.get("source")


def _choose(storage: Storage, settings: Settings, raster_id: str) -> tuple[RenderSpec, Thumbnail]:
    """The default render of the original file and the thumbnail drawn with it (read before anything is written)."""
    with open_raster(storage.original_path(raster_id), settings) as src:
        spec = choose_render(src)
        return spec, build_thumbnail(src, spec, settings)


def _backup(source_path, backup_path) -> None:
    if source_path.is_file() and not backup_path.exists():
        shutil.copy2(source_path, backup_path)


def _updated_metadata(metadata: dict[str, Any], spec: RenderSpec, thumbnail: Thumbnail) -> dict[str, Any]:
    raster_id = metadata["id"]
    updated = {
        **metadata,
        "render": {
            "version": RENDER_VERSION,
            "mode": spec.mode,
            "bands": spec.bands,
            "source": spec.source,
            "stretch": thumbnail.stretch,
        },
        "thumbnailUrl": f"/api/rasters/{raster_id}/thumbnail.png?v={RENDER_VERSION}",
        "thumbnailWidth": thumbnail.width,
        "thumbnailHeight": thumbnail.height,
    }
    if metadata.get("map"):  # a raster that is not shown on the map has no map tile URL to move
        version = map_render_version(RENDER_VERSION)
        updated["map"] = {
            **metadata["map"],
            "renderVersion": version,
            "tileUrlTemplate": f"/api/rasters/{raster_id}/map-tiles/{{z}}/{{x}}/{{y}}.png?v={version}",
        }
    return updated


def run(storage: Storage, settings: Settings, apply: bool = False) -> Summary:
    summary = Summary()
    rasters = storage.list_metadata()
    print(f"{'DRY RUN' if not apply else 'APPLY'}: {len(rasters)} raster(s) in storage")
    for metadata in rasters:
        raster_id, filename = metadata["id"], metadata.get("filename", "?")
        if metadata.get("render", {}).get("version", 1) >= RENDER_VERSION:
            summary.skipped += 1
            continue
        try:
            spec, thumbnail = _choose(storage, settings, raster_id)
            after = _describe(spec.mode, spec.bands, spec.source)
            if apply:
                updated = _updated_metadata(metadata, spec, thumbnail)
                folder = storage.raster_dir(raster_id)
                _backup(storage.metadata_path(raster_id), folder / "metadata.v1.json")
                _backup(storage.thumbnail_path(raster_id), folder / "thumbnail.v1.png")
                write_bytes_atomic(storage.thumbnail_path(raster_id), thumbnail.png)
                storage.save_metadata(raster_id, updated)  # last: the raster changes version only now
        except Exception as error:  # one broken raster must not stop the others
            logger.warning("Could not re-render raster %s", raster_id, exc_info=True)
            print(f"ERROR  {raster_id}  {filename}: {type(error).__name__}")
            summary.failed.append(raster_id)
            continue
        mode, bands, source = _before(metadata)
        changed = (mode, bands) != (spec.mode, spec.bands)  # the source is new for every raster, so it does not count
        print(f"{'CHANGE' if changed else 'SAME  '}  {raster_id}  {filename}: {_describe(mode, bands, source)} -> {after}")
        summary.updated += 1
    verb = "updated" if apply else "would update"
    print(f"{verb} {summary.updated}, skipped {summary.skipped} (already version {RENDER_VERSION}), "
          f"failed {len(summary.failed)}")
    for raster_id in summary.failed:
        print(f"  failed: {raster_id}")
    if not apply and summary.updated:
        print("Nothing was written. Run again with --apply to write the changes.")
    return summary


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Move rasters uploaded before CR-12 to default render version 2.")
    parser.add_argument("--apply", action="store_true", help="write the changes (default: dry run)")
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    settings = get_settings()
    summary = run(Storage(settings.storage_dir), settings, apply=args.apply)
    return 1 if summary.failed else 0


if __name__ == "__main__":
    sys.exit(main())
