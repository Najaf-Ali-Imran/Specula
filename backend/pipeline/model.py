"""Stage 4: Train, save, load, and run the local HAPT activity classifier."""

import math
from pathlib import Path
import joblib
import numpy as np
from sklearn.linear_model import LogisticRegression

ARTIFACTS_DIR = Path(__file__).resolve().parent.parent / "artifacts"
MODEL_VERSION = "hapt-local-v1"


def train_model(X_train_t, y_train, X_test_raw, y_test, labels_map):
    clf = LogisticRegression(max_iter=1000, C=2.0)
    clf.fit(X_train_t, y_train)

    # Pick 1 real held-out test sample per class for the Virtual Phone UI
    samples = []
    for label_id in sorted(labels_map.keys()):
        matches = np.where(y_test == label_id)[0]
        if len(matches) > 0:
            idx = int(matches[0])
            samples.append({
                "label_id": int(label_id),
                "activity": labels_map[label_id],
                "features": [round(float(x), 5) for x in X_test_raw[idx]],
            })

    bundle_data = {
        "model": clf,
        "labels": labels_map,
        "version": MODEL_VERSION,
        "samples": samples,
    }

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle_data, ARTIFACTS_DIR / "hapt_model.joblib")
    print("model saved, version:", MODEL_VERSION, "samples:", len(samples))
    return clf, bundle_data


def load_bundle():
    trans_path = ARTIFACTS_DIR / "transformers.joblib"
    model_path = ARTIFACTS_DIR / "hapt_model.joblib"
    if not trans_path.exists() or not model_path.exists():
        return None

    transformers = joblib.load(trans_path)
    data = joblib.load(model_path)
    return {
        "transformers": transformers,
        "model": data["model"],
        "labels": data["labels"],
        "version": data["version"],
        "samples": data["samples"],
    }


def predict_row(bundle, features):
    if len(features) != 561 or not all(math.isfinite(x) for x in features):
        raise ValueError("Expected 561 finite float features")

    X = np.array(features, dtype=np.float32).reshape(1, -1)
    X_t = bundle["transformers"].transform(X)

    clf = bundle["model"]
    labels = bundle["labels"]
    probs = clf.predict_proba(X_t)[0]
    classes = clf.classes_

    best_idx = int(np.argmax(probs))
    pred_id = int(classes[best_idx])
    conf = float(probs[best_idx])

    order = np.argsort(probs)[::-1][:3]
    top_scores = []
    for i in order:
        cid = int(classes[i])
        top_scores.append({
            "label_id": cid,
            "activity": labels.get(cid, str(cid)),
            "confidence": round(float(probs[i]), 4),
        })

    return {
        "label_id": pred_id,
        "activity": labels.get(pred_id, str(pred_id)),
        "confidence": round(conf, 4),
        "top_scores": top_scores,
    }

