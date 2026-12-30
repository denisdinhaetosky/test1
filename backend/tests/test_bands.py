"""CR-09 / BE-12: band information and the Red/NIR suggestion in raster metadata."""

import json
import threading
import warnings
from pathlib import Path

import numpy as np
import pytest
import rasterio
from fastapi.testclient import TestClient
from rasterio.enums import ColorInterp
from rasterio.transform import from_origin

from app.config import Settings
from app.services.bands import suggest_index_bands
from tests.test_api_rasters import upload

CI = ColorInterp


def make_tif(
    path: Path,
    count: int = 4,
    descriptions: list[str | None] | None = None,
    wavelengths: list[float | None] | None = None,
    scales: list[float] | None = None,
    offsets: list[float] | None = None,
    colorinterp: list[ColorInterp] | None = None,
    dtype: str = "uint16",
    crs: str | None = "EPSG:32633",
) -> Path:
    profile = {"driver": "GTiff", "width": 64, "height": 64, "count": count, "dtype": dtype}
    if crs:
        profile.update(crs=crs, transform=from_origin(500000, 4500000, 10, 10))
    data = (np.arange(64 * 64, dtype=np.int64).reshape(1, 64, 64) % 200 + 1).astype(dtype).repeat(count, axis=0)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", rasterio.errors.NotGeoreferencedWarning)
        dst = rasterio.open(path, "w", **profile)
    with dst:
        dst.write(data)
        for index, text in enumerate(descriptions or [], start=1):
            if text is not None:
                dst.set_band_description(index, text)
        for index, value in enumerate(wavelengths or [], start=1):
            if value is not None:
                dst.update_tags(index, ns="IMAGERY", CENTRAL_WAVELENGTH_UM=str(value))
        if scales:
            dst.scales = scales
        if offsets:
            dst.offsets = offsets
        if colorinterp:
            dst.colorinterp = colorinterp
    return path


def metadata_of(client: TestClient, path: Path) -> dict:
    response = upload(client, path)
    assert response.status_code == 201, response.text
    return response.json()


def entry(band: int, description=None, color_interp="gray", wavelength=None) -> dict:
    return {"band": band, "description": description, "colorInterp": color_interp, "wavelengthUm": wavelength,
            "scale": 1.0, "offset": 0.0}


# TC-BE12-01
def test_description_gives_red_and_nir(client: TestClient, tmp_path: Path) -> None:
    meta = metadata_of(client, make_tif(tmp_path / "a.tif", descriptions=["Blue", "Green", "Red", "NIR"]))
    assert [b["description"] for b in meta["bandInfo"]] == ["Blue", "Green", "Red", "NIR"]
    assert [b["band"] for b in meta["bandInfo"]] == [1, 2, 3, 4]
    assert meta["indexBandSuggestion"] == {"red": 3, "nir": 4, "source": {"red": "description", "nir": "description"}}


# TC-BE12-02
def test_color_interpretation_gives_red_and_leaves_an_unnamed_band(client: TestClient, tmp_path: Path) -> None:
    path = make_tif(tmp_path / "b.tif", colorinterp=[CI.red, CI.green, CI.blue, CI.undefined])
    meta = metadata_of(client, path)
    assert [b["colorInterp"] for b in meta["bandInfo"]] == ["red", "green", "blue", "undefined"]
    assert meta["indexBandSuggestion"] == {"red": 1, "nir": None, "source": {"red": "colorInterp", "nir": None}}


def test_nir_color_interpretation_is_available(client: TestClient, tmp_path: Path) -> None:
    """GDAL 3.10+ has a NIR colour interpretation (rasterio exposes it): it is the first source for the NIR role."""
    path = make_tif(tmp_path / "nir.tif", colorinterp=[CI.red, CI.green, CI.blue, CI.nir])
    meta = metadata_of(client, path)
    assert meta["bandInfo"][3]["colorInterp"] == "nir"
    assert meta["indexBandSuggestion"] == {
        "red": 1, "nir": 4, "source": {"red": "colorInterp", "nir": "colorInterp"},
    }


# TC-BE12-03
def test_wavelength_gives_red_and_nir(client: TestClient, tmp_path: Path) -> None:
    meta = metadata_of(client, make_tif(tmp_path / "c.tif", wavelengths=[0.49, 0.56, 0.665, 0.842]))
    assert [b["wavelengthUm"] for b in meta["bandInfo"]] == [0.49, 0.56, 0.665, 0.842]
    assert meta["indexBandSuggestion"] == {"red": 3, "nir": 4, "source": {"red": "wavelength", "nir": "wavelength"}}


# TC-BE12-04 and AC3: a band code or a band position is never enough
def test_band_codes_are_not_used(client: TestClient, tmp_path: Path) -> None:
    meta = metadata_of(client, make_tif(tmp_path / "d.tif", descriptions=["B2", "B3", "B4", "B8"]))
    assert meta["indexBandSuggestion"] == {"red": None, "nir": None, "source": {"red": None, "nir": None}}
    meta = metadata_of(client, make_tif(tmp_path / "e.tif", descriptions=["B02", "B03", "B04", "B08"]))
    assert meta["indexBandSuggestion"]["red"] is None and meta["indexBandSuggestion"]["nir"] is None


def test_file_without_any_band_information(client: TestClient, tmp_path: Path) -> None:
    meta = metadata_of(client, make_tif(tmp_path / "plain.tif"))
    assert meta["bandInfo"] == [
        {"band": i, "description": None, "colorInterp": "gray" if i == 1 else "undefined", "wavelengthUm": None,
         "scale": 1.0, "offset": 0.0}
        for i in range(1, 5)
    ]
    assert meta["indexBandSuggestion"] == {"red": None, "nir": None, "source": {"red": None, "nir": None}}


# TC-BE12-05
def test_two_matching_bands_give_null(client: TestClient, tmp_path: Path) -> None:
    meta = metadata_of(client, make_tif(tmp_path / "f.tif", descriptions=["Red", "Green", "Red", "NIR"]))
    assert meta["indexBandSuggestion"] == {"red": None, "nir": 4, "source": {"red": None, "nir": "description"}}


# TC-BE12-06
def test_scale_and_offset_per_band(client: TestClient, tmp_path: Path) -> None:
    path = make_tif(tmp_path / "g.tif", scales=[0.0001, 0.0001, 0.0002, 1.0], offsets=[-0.1, -0.1, 0.0, 5.0])
    meta = metadata_of(client, path)
    assert [(b["scale"], b["offset"]) for b in meta["bandInfo"]] == [(0.0001, -0.1), (0.0001, -0.1), (0.0002, 0.0), (1.0, 5.0)]
    assert meta["scales"] == [0.0001, 0.0001, 0.0002, 1.0]  # the CR-04 fields are unchanged


def test_blank_description_is_null(client: TestClient, tmp_path: Path) -> None:
    meta = metadata_of(client, make_tif(tmp_path / "h.tif", count=2, descriptions=["   ", "Red"]))
    assert [b["description"] for b in meta["bandInfo"]] == [None, "Red"]


def test_raster_without_georeference_has_band_info(client: TestClient, tmp_path: Path) -> None:
    meta = metadata_of(client, make_tif(tmp_path / "i.tif", count=3, dtype="uint8", crs=None,
                                        colorinterp=[CI.red, CI.green, CI.blue]))
    assert meta["indexBandSuggestion"]["red"] == 1


# Source order and the rules of §6.2 on plain data, without files
def test_color_interpretation_wins_over_description_and_wavelength() -> None:
    bands = [entry(1, color_interp="red"), entry(2, description="Red", wavelength=0.65), entry(3, color_interp="green")]
    assert suggest_index_bands(bands)["red"] == 1
    assert suggest_index_bands(bands)["source"]["red"] == "colorInterp"


def test_description_wins_over_wavelength() -> None:
    bands = [entry(1, wavelength=0.65), entry(2, description="red")]
    assert suggest_index_bands(bands)["red"] == 2


def test_roles_are_independent() -> None:
    bands = [entry(1, description="Red"), entry(2, wavelength=0.8)]
    assert suggest_index_bands(bands) == {"red": 1, "nir": 2, "source": {"red": "description", "nir": "wavelength"}}


def test_ambiguous_first_source_is_not_rescued_by_a_later_one() -> None:
    bands = [entry(1, description="Red"), entry(2, description="Red"), entry(3, wavelength=0.66)]
    assert suggest_index_bands(bands)["red"] is None


@pytest.mark.parametrize("text", ["red", "RED", " Red ", "re d", "Red Edge", "red edge 1", "Redd", "B4", "Red (665 nm)"])
def test_only_whole_word_red_matches(text: str) -> None:
    expected = 1 if text.strip().lower() == "red" else None
    assert suggest_index_bands([entry(1, description=text)])["red"] == expected


@pytest.mark.parametrize(
    "text, expected",
    [("NIR", 1), ("nir", 1), ("Near Infrared", 1), ("near-infrared", 1), ("  NEAR   INFRARED ", 1),
     ("Near_Infrared", None), ("NIR narrow", None), ("SWIR", None), ("Infrared", None), ("B8", None)],
)
def test_nir_descriptions(text: str, expected: int | None) -> None:
    assert suggest_index_bands([entry(1, description=text)])["nir"] == expected


@pytest.mark.parametrize(
    "wavelength, red, nir",
    [(0.619, None, None), (0.62, 1, None), (0.665, 1, None), (0.69, 1, None), (0.691, None, None), (0.75, None, None),
     (0.76, None, 1), (0.842, None, 1), (0.90, None, 1), (0.901, None, None), (1.6, None, None), (0.49, None, None)],
)
def test_wavelength_ranges_include_their_ends(wavelength: float, red: int | None, nir: int | None) -> None:
    result = suggest_index_bands([entry(1, wavelength=wavelength)])
    assert (result["red"], result["nir"]) == (red, nir)


def test_no_bands() -> None:
    assert suggest_index_bands([]) == {"red": None, "nir": None, "source": {"red": None, "nir": None}}


# TC-BE12-07
def old_style(settings: Settings, raster_id: str) -> Path:
    path = settings.storage_dir / raster_id / "metadata.json"
    metadata = json.loads(path.read_text(encoding="utf-8"))
    del metadata["bandInfo"], metadata["indexBandSuggestion"]
    path.write_text(json.dumps(metadata), encoding="utf-8")
    return path


def test_old_raster_gets_band_info_once(
    client: TestClient, settings: Settings, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    uploaded = metadata_of(client, make_tif(tmp_path / "old.tif", descriptions=["Blue", "Green", "Red", "NIR"]))
    path = old_style(settings, uploaded["id"])
    saved: list[str] = []
    from app.services.storage import Storage

    original_save = Storage.save_metadata

    def spy(self, raster_id, metadata):
        saved.append(raster_id)
        original_save(self, raster_id, metadata)

    monkeypatch.setattr(Storage, "save_metadata", spy)
    first = client.get(f"/api/rasters/{uploaded['id']}")
    assert first.json() == uploaded
    assert saved == [uploaded["id"]]
    assert json.loads(path.read_text(encoding="utf-8"))["indexBandSuggestion"]["red"] == 3
    assert client.get(f"/api/rasters/{uploaded['id']}").json() == uploaded
    assert client.get("/api/rasters").json()["items"] == [uploaded]
    assert saved == [uploaded["id"]]


def test_old_raster_that_cannot_be_read_now_is_not_stored(
    client: TestClient, settings: Settings, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    uploaded = metadata_of(client, make_tif(tmp_path / "t.tif", descriptions=["Blue", "Green", "Red", "NIR"]))
    path = old_style(settings, uploaded["id"])
    before = path.read_bytes()

    def locked(*args, **kwargs):
        raise PermissionError("locked")

    with monkeypatch.context() as patch:
        patch.setattr("app.services.bands.rasterio.open", locked)
        response = client.get(f"/api/rasters/{uploaded['id']}")
        assert response.status_code == 200
        assert response.json()["bandInfo"] == [] and path.read_bytes() == before  # reported, not stored
    assert client.get(f"/api/rasters/{uploaded['id']}").json() == uploaded  # next request reads it again


def test_old_raster_whose_file_is_gone_is_stored_without_bands(client: TestClient, settings: Settings, tmp_path: Path) -> None:
    uploaded = metadata_of(client, make_tif(tmp_path / "gone.tif"))
    path = old_style(settings, uploaded["id"])
    (settings.storage_dir / uploaded["id"] / "original.tif").unlink()
    body = client.get(f"/api/rasters/{uploaded['id']}").json()
    assert body["bandInfo"] == [] and body["indexBandSuggestion"]["red"] is None
    assert json.loads(path.read_text(encoding="utf-8"))["bandInfo"] == []


def test_concurrent_reads_of_an_old_raster_agree(client: TestClient, settings: Settings, tmp_path: Path) -> None:
    uploaded = metadata_of(client, make_tif(tmp_path / "par.tif", descriptions=["Blue", "Green", "Red", "NIR"]))
    old_style(settings, uploaded["id"])
    results: list[dict] = []

    def get() -> None:
        results.append(client.get(f"/api/rasters/{uploaded['id']}").json())

    threads = [threading.Thread(target=get) for _ in range(8)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert len(results) == 8 and all(item == uploaded for item in results)
