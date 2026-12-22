"""Fetch only pinned public inputs to a new local v5 workspace."""
import argparse
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import re
import sys
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from download_data import LDKRSI, REBAS, fetch

ARCHIVES = {
    "2024": "1711009c9d3bac68ca13b2b68f409587fdce2deea3c9fbb5ad68131fccb1d19f",
    "2025": "eb84d824e0fdce032a47aebcad5d2f64610629adbb806dd23d7e282eb6d390f6",
}
FIELDING = {
    "2022": "d919ec1b294d73039b3c0cd70692a3ee23337b1f2a66d1e25aa59f14feabce85",
    "2023": "a045636f01cd523d2dfd8a2064f744d2a9232dbef89808cd21341def4cd187fd",
    "2024": "90082a8296f44f88998778b18fcd3b684b23472494e09eadbff0e4b690860e62",
}


def checked(url, expected):
    data = fetch(url)
    if sha256(data).hexdigest() != expected:
        raise ValueError(f"Source changed: {url}")
    return data


def collect(folder):
    if (ROOT / "output").resolve() not in folder.parents:
        raise ValueError("Use a new workspace under output/")
    folder.mkdir(parents=True, exist_ok=False)
    for year, expected in ARCHIVES.items():
        target = folder / "data/rebas" / year
        target.mkdir(parents=True)
        with ZipFile(BytesIO(checked(REBAS[year], expected))) as archive:
            for item in archive.infolist():
                base = Path(item.filename).name
                if re.fullmatch(r"(?:CPBL-2024|中職2025年)-G\d+\.json", base):
                    with (target / base).open("xb") as stream:
                        stream.write(archive.read(item))
        if len(list(target.glob("*.json"))) != 360:
            raise ValueError(f"Missing games in {year}")
    target = folder / "data/ldkrsi"
    target.mkdir()
    for year, expected in FIELDING.items():
        (target / f"fieldings_{year}.csv").write_bytes(
            checked(f"{LDKRSI}CPBL/fieldings/{year}.csv", expected))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    collect(parser.parse_args().folder.resolve())
