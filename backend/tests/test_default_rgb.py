"""CR-12 / BE-19: default R/G/B of multi-band rasters (four sources), `render.source`, render version 2."""

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from rasterio.enums import ColorInterp

from app.config import Settings
from app.services.bands import choose_rgb_bands
from app.services.render import RENDER_VERSION
from app.services.storage import Storage
from tests.test_bands import entry, make_tif, metadata_of
from tests.test_map_tile import tile_url, upload_id
from tests.test_map_tile_style import center_tile

CI = ColorInterp
UNDEFINED = "undefined"


def bands(*specs: dict) -> list[dict]:
    """bandInfo from keyword dicts: band numbers follow the order."""
    return [entry(index, **spec) for index, spec in enumerate(specs, start=1)]


# TC-BE19-01: every source, in order
@pytest.mark.parametrize(("info", "expected"), [
    # 1: colour interpretation
    (bands(dict(color_interp="red"), dict(color_interp="green"), dict(color_interp="blue")),
     ("rgb", [1, 2, 3], "colorInterp")),
    (bands(dict(color_interp="blue"), dict(color_interp="green"), dict(color_interp="red"), dict(color_interp="gray")),
     ("rgb", [3, 2, 1], "colorInterp")),
    # 2: description (case and spaces do not matter); wins over wavelength and order
    (bands(dict(description="Blue"), dict(description=" GREEN "), dict(description="red"), dict(description="NIR")),
     ("rgb", [3, 2, 1], "description")),
    (bands(dict(description="Blue", wavelength=0.8), dict(description="Green", wavelength=0.3),
           dict(description="Red", wavelength=0.55)),
     ("rgb", [3, 2, 1], "description")),
    # 3: wavelength
    (bands(dict(wavelength=0.49), dict(wavelength=0.56), dict(wavelength=0.665), dict(wavelength=0.84)),
     ("rgb", [3, 2, 1], "wavelength")),
    (bands(dict(wavelength=0.665), dict(wavelength=0.56), dict(wavelength=0.49)), ("rgb", [1, 2, 3], "wavelength")),
    # 4: band order
    (bands(dict(), dict(), dict(), dict()), ("rgb", [1, 2, 3], "bandOrder")),
    (bands(dict(description="B2"), dict(description="B3"), dict(description="B4")), ("rgb", [1, 2, 3], "bandOrder")),
])
def test_each_source(info: list[dict], expected: tuple[str, list[int], str]) -> None:
    assert choose_rgb_bands(info) == expected


# TC-BE19-02: a source that is ambiguous or incomplete is skipped; results of two sources are not mixed
def test_ambiguous_or_incomplete_sources_fall_through() -> None:
    twice_red = bands(dict(description="Red", wavelength=0.49), dict(description="Green", wavelength=0.56),
                      dict(description="Red", wavelength=0.665), dict(description="Blue", wavelength=0.3))
    assert choose_rgb_bands(twice_red) == ("rgb", [3, 2, 1], "wavelength")  # "Red" twice: the names are skipped
    no_blue = bands(dict(description="Red", wavelength=0.3), dict(description="Green", wavelength=0.56),
                    dict(description="Red", wavelength=0.665))
    assert choose_rgb_bands(no_blue) == ("rgb", [1, 2, 3], "bandOrder")  # names clash, wavelengths miss blue
    names_then_wavelength = bands(dict(description="Red", wavelength=0.49), dict(description="Red", wavelength=0.56),
                                  dict(description="x", wavelength=0.665))
    assert choose_rgb_bands(names_then_wavelength) == ("rgb", [3, 2, 1], "wavelength")
    missing_blue = bands(dict(description="Red"), dict(description="Green"), dict(description="NIR"))
    assert choose_rgb_bands(missing_blue) == ("rgb", [1, 2, 3], "bandOrder")  # not "red, green + order"
    half_interp = bands(dict(color_interp="red"), dict(color_interp="green"), dict(description="Blue"))
    assert choose_rgb_bands(half_interp)[2] == "bandOrder"  # descriptions alone are not complete either
    same_band = bands(dict(wavelength=0.52), dict(wavelength=0.30), dict(wavelength=0.665))
    assert choose_rgb_bands(same_band) == ("rgb", [1, 2, 3], "bandOrder")  # band 1 is both blue and green
    out_of_range = bands(dict(wavelength=0.44), dict(wavelength=0.56), dict(wavelength=0.665))
    assert choose_rgb_bands(out_of_range)[2] == "bandOrder"


# TC-BE19-03: alpha, 2 bands, 1 band
def test_alpha_and_too_few_bands() -> None:
    first_alpha = bands(dict(color_interp="alpha"), dict(), dict(), dict())
    assert choose_rgb_bands(first_alpha) == ("rgba", [2, 3, 4], "bandOrder")
    last_alpha = bands(dict(), dict(), dict(), dict(color_interp="alpha"))
    assert choose_rgb_bands(last_alpha) == ("rgba", [1, 2, 3], "bandOrder")
    named = bands(dict(description="Blue"), dict(description="Green"), dict(description="Red"),
                  dict(color_interp="alpha", description="Red"))
    assert choose_rgb_bands(named) == ("rgba", [3, 2, 1], "description")  # the alpha band is not a colour
    assert choose_rgb_bands(bands(dict(), dict(), dict(color_interp="alpha"))) is None  # only 2 colour bands
    assert choose_rgb_bands(bands(dict(), dict())) is None
    assert choose_rgb_bands(bands(dict())) is None
    assert choose_rgb_bands([]) is None


# TC-BE19-04: through the upload API
def test_upload_four_named_bands(client: TestClient, tmp_path: Path) -> None:
    meta = metadata_of(client, make_tif(tmp_path / "s2.tif", descriptions=["Blue", "Green", "Red", "NIR"]))
    assert meta["render"]["mode"] == "rgb" and meta["render"]["bands"] == [3, 2, 1]
    assert meta["render"]["source"] == "description" and meta["render"]["version"] == RENDER_VERSION == 2
    assert meta["thumbnailUrl"] == f"/api/rasters/{meta['id']}/thumbnail.png?v=2"
    assert meta["map"]["renderVersion"] == "r2-m1"
    assert client.get(meta["thumbnailUrl"]).status_code == 200


def test_upload_four_bands_without_information(client: TestClient, tmp_path: Path) -> None:
    meta = metadata_of(client, make_tif(tmp_path / "plain4.tif", colorinterp=[CI.undefined] * 4))
    assert (meta["render"]["mode"], meta["render"]["bands"], meta["render"]["source"]) == ("rgb", [1, 2, 3], "bandOrder")
    assert meta["render"]["stretch"] is not None and len(meta["render"]["stretch"]) == 3  # uint16: P2-98 per band


def test_upload_by_wavelength_and_other_fixtures(client: TestClient, tmp_path: Path, rgba_tif: Path,
                                                 palette_tif: Path, small_tif: Path, two_band_tif: Path) -> None:
    meta = metadata_of(client, make_tif(tmp_path / "wl.tif", count=3, wavelengths=[0.665, 0.56, 0.49],
                                        colorinterp=[CI.undefined] * 3))
    assert (meta["render"]["bands"], meta["render"]["source"]) == ([1, 2, 3], "wavelength")
    expected = {rgba_tif: ("rgba", "colorInterp"), palette_tif: ("palette", None), small_tif: ("gray", None),
                two_band_tif: ("fallback-gray", None)}
    for path, (mode, source) in expected.items():
        render = metadata_of(client, path)["render"]
        assert (render["mode"], render["source"], render["version"]) == (mode, source, 2)


# TC-BE19-05: the Red/NIR suggestion keeps repeating what the file says, not the default colours
def test_index_suggestion_is_unchanged(client: TestClient, tmp_path: Path) -> None:
    named = metadata_of(client, make_tif(tmp_path / "n.tif", descriptions=["Blue", "Green", "Red", "NIR"]))
    assert named["indexBandSuggestion"]["red"] == 3 and named["indexBandSuggestion"]["nir"] == 4
    plain = metadata_of(client, make_tif(tmp_path / "p.tif", colorinterp=[CI.undefined] * 4))
    assert plain["render"]["source"] == "bandOrder"
    assert plain["indexBandSuggestion"] == {"red": None, "nir": None, "source": {"red": None, "nir": None}}
    codes = metadata_of(client, make_tif(tmp_path / "c.tif", descriptions=["B2", "B3", "B4", "B8"]))
    assert codes["indexBandSuggestion"]["red"] is None and codes["render"]["source"] == "bandOrder"


# TC-BE19-06: a raster stored with version 1 keeps working (not recomputed until BE-20)
def test_version_1_metadata_still_served(client: TestClient, storage: Storage, settings: Settings,
                                         geo_rgba_tif: Path) -> None:
    raster_id = upload_id(client, geo_rgba_tif)
    metadata = storage.load_metadata(raster_id)
    metadata["render"] = {"version": 1, "mode": "rgba", "bands": [1, 2, 3], "stretch": metadata["render"]["stretch"]}
    metadata["thumbnailUrl"] = f"/api/rasters/{raster_id}/thumbnail.png"
    metadata["map"]["renderVersion"] = "r1-m1"
    metadata["map"]["tileUrlTemplate"] = metadata["map"]["tileUrlTemplate"].replace("r2-m1", "r1-m1")
    storage.save_metadata(raster_id, metadata)
    stored = json.loads((storage.raster_dir(raster_id) / "metadata.json").read_text())
    assert "source" not in stored["render"]
    got = client.get(f"/api/rasters/{raster_id}").json()
    assert got["render"]["version"] == 1 and got["thumbnailUrl"].endswith("thumbnail.png")
    assert client.get(got["thumbnailUrl"]).status_code == 200
    assert client.get(f"/api/rasters/{raster_id}/tiles/0/0.png?size=128").status_code == 200
    assert (storage.raster_dir(raster_id) / "cache" / "tiles" / "v1" / "0_0" / "128.png").is_file()
    z, x, y = center_tile(client, raster_id)
    assert client.get(tile_url(raster_id, z, x, y, v="r1-m1")).status_code == 200
    assert (storage.raster_dir(raster_id) / "cache" / "map-tiles" / "r1-m1" / str(z) / str(x) / f"{y}.png").is_file()
