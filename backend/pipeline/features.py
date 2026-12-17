"""Stage 3: Build and save feature transformations fit on training data only."""

from pathlib import Path
import joblib
from sklearn.decomposition import PCA
from sklearn.feature_selection import VarianceThreshold
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

ARTIFACTS_DIR = Path(__file__).resolve().parent.parent / "artifacts"


def make_features(clean_df):
    feat_cols = [f"f{i}" for i in range(561)]
    train_df = clean_df[clean_df["split"] == "train"]
    test_df = clean_df[clean_df["split"] == "test"]

    if len(test_df) < 0.2 * len(clean_df):
        X_all = clean_df[feat_cols].to_numpy()
        y_all = clean_df["label"].to_numpy()
        X_train, X_test, y_train, y_test = train_test_split(
            X_all, y_all, test_size=0.2, stratify=y_all, random_state=42
        )
    else:
        X_train = train_df[feat_cols].to_numpy()
        y_train = train_df["label"].to_numpy()
        X_test = test_df[feat_cols].to_numpy()
        y_test = test_df["label"].to_numpy()

    pipe = Pipeline([
        ("var", VarianceThreshold(threshold=0.001)),
        ("scaler", StandardScaler()),
        ("pca", PCA(n_components=80, random_state=42)),
    ])

    # Fit on train only to avoid data leakage
    X_train_t = pipe.fit_transform(X_train)
    X_test_t = pipe.transform(X_test)

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipe, ARTIFACTS_DIR / "transformers.joblib")

    print("features ready:", X_train_t.shape, X_test_t.shape)
    return X_train_t, X_test_t, y_train, y_test, X_test

