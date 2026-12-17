"""Stage 2: Clean HAPT data by fixing nulls, duplicates, and outliers."""

import numpy as np
import pandas as pd


def clean_data(rows, labels_map):
    feat_cols = [f"f{i}" for i in range(561)]
    df = pd.DataFrame([r["features"] for r in rows], columns=feat_cols)
    df["label"] = [int(r["label"]) for r in rows]
    df["split"] = [r["split"] for r in rows]
    df["activity"] = [labels_map.get(int(r["label"]), "unknown").strip().lower() for r in rows]

    print("before clean:", len(df), "nulls:", int(df.isna().sum().sum()))

    # Median handles skewed sensor values safely
    for col in feat_cols:
        if df[col].isna().any():
            df[col] = df[col].fillna(df[col].median())

    clean_df = df.drop_duplicates(subset=feat_cols + ["label"]).copy()

    # Remove extreme L2 norm outliers while keeping rare transition classes (7..12)
    norms = np.linalg.norm(clean_df[feat_cols].to_numpy(), axis=1)
    q1 = np.percentile(norms, 25)
    q3 = np.percentile(norms, 75)
    iqr = q3 - q1
    lower = q1 - 3.0 * iqr
    upper = q3 + 3.0 * iqr
    keep_mask = ((norms >= lower) & (norms <= upper)) | (clean_df["label"] >= 7)
    clean_df = clean_df[keep_mask].copy()

    for col in feat_cols:
        clean_df[col] = clean_df[col].astype("float32")
    clean_df["label"] = clean_df["label"].astype(int)
    clean_df["activity"] = clean_df["activity"].str.strip().str.lower()

    print("after clean:", len(clean_df), "dropped:", len(df) - len(clean_df))
    return clean_df

