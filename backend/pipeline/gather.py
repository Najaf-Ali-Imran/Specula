"""Stage 1: Load and validate the UCI HAPT dataset and save raw records."""

import math
from pathlib import Path
from typing import Literal
import zipfile
import httpx
import numpy as np
from pydantic import BaseModel, field_validator

from db import raw_col

RAW_DIR = Path(__file__).resolve().parent.parent / "data" / "raw" / "hapt"
LOCAL_ZIP = Path(r"C:\Users\Najaf\Downloads\smartphone+based+recognition+of+human+activities+and+postural+transitions.zip")
UCI_URL = "https://archive.ics.uci.edu/static/public/341/smartphone+based+recognition+of+human+activities+and+postural+transitions.zip"


class HaptRow(BaseModel):
    features: list[float]
    label: int
    split: Literal["train", "test"]

    @field_validator("features")
    @classmethod
    def check_features(cls, val):
        if len(val) != 561:
            raise ValueError("Expected 561 features")
        if not all(math.isfinite(x) for x in val):
            raise ValueError("Features must be finite")
        return val

    @field_validator("label")
    @classmethod
    def check_label(cls, val):
        if val < 1 or val > 12:
            raise ValueError("Label must be 1..12")
        return val


def find_file(name):
    matches = list(RAW_DIR.rglob(name))
    return matches[0] if matches else None


def ensure_hapt_files():
    if find_file("X_train.txt"):
        return

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    zip_path = LOCAL_ZIP if LOCAL_ZIP.exists() else RAW_DIR / "hapt.zip"

    if not zip_path.exists():
        print("downloading UCI HAPT dataset...")
        res = httpx.get(UCI_URL, follow_redirects=True, timeout=120)
        res.raise_for_status()
        zip_path.write_bytes(res.content)

    with zipfile.ZipFile(zip_path, "r") as zf:
        zf.extractall(RAW_DIR)


def load_labels():
    path = find_file("activity_labels.txt")
    labels = {}
    for line in path.read_text().splitlines():
        parts = line.strip().split()
        if len(parts) >= 2:
            labels[int(parts[0])] = parts[1].strip()
    return labels


def gather_data():
    ensure_hapt_files()
    labels_map = load_labels()

    splits = [
        ("train", find_file("X_train.txt"), find_file("y_train.txt")),
        ("test", find_file("X_test.txt"), find_file("y_test.txt")),
    ]

    rows = []
    bad_count = 0
    for split_name, x_path, y_path in splits:
        X_arr = np.loadtxt(x_path)
        y_arr = np.loadtxt(y_path, dtype=int)
        for feats, lbl in zip(X_arr, y_arr):
            try:
                row = HaptRow(features=feats.tolist(), label=int(lbl), split=split_name)
                rows.append({"features": row.features, "label": row.label, "split": row.split})
            except Exception:
                bad_count += 1

    # Save rounded floats in batches of 500 to keep Atlas writes fast
    raw_col.delete_many({})
    batch = []
    saved = 0
    for row in rows:
        batch.append({
            "features": [round(x, 4) for x in row["features"]],
            "label": row["label"],
            "split": row["split"],
        })
        if len(batch) == 500:
            raw_col.insert_many(batch)
            saved += len(batch)
            batch = []
    if batch:
        raw_col.insert_many(batch)
        saved += len(batch)

    print("gathered rows:", len(rows), "saved to db:", saved, "rejected:", bad_count)
    return rows, labels_map

