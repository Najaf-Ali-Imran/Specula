"""Stage 5: Compute test metrics, confusion matrix, and ROC curve and save to MongoDB."""

from datetime import datetime, timezone
import numpy as np
from sklearn.metrics import (
    accuracy_score,
    auc,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_curve,
)
from sklearn.preprocessing import label_binarize

from db import metrics_col


def eval_model(clf, X_test_t, y_test, labels_map, version="hapt-local-v1"):
    y_pred = clf.predict(X_test_t)
    y_prob = clf.predict_proba(X_test_t)

    acc = float(accuracy_score(y_test, y_pred))
    prec = float(precision_score(y_test, y_pred, average="weighted", zero_division=0))
    rec = float(recall_score(y_test, y_pred, average="weighted", zero_division=0))
    f1 = float(f1_score(y_test, y_pred, average="weighted", zero_division=0))

    classes = sorted(labels_map.keys())
    class_names = [labels_map[c] for c in classes]
    cm = confusion_matrix(y_test, y_pred, labels=classes).tolist()

    # Macro-average One-vs-Rest ROC curve sampled to 35 points
    y_bin = label_binarize(y_test, classes=classes)
    fpr_grid = np.linspace(0.0, 1.0, 35)
    mean_tpr = np.zeros_like(fpr_grid)
    for i in range(len(classes)):
        fpr_i, tpr_i, _ = roc_curve(y_bin[:, i], y_prob[:, i])
        mean_tpr += np.interp(fpr_grid, fpr_i, tpr_i)
    mean_tpr /= len(classes)
    mean_tpr[0] = 0.0
    mean_tpr[-1] = 1.0
    roc_auc = float(auc(fpr_grid, mean_tpr))

    roc_points = [
        {"fpr": round(float(f), 4), "tpr": round(float(t), 4)}
        for f, t in zip(fpr_grid, mean_tpr)
    ]

    doc = {
        "model_version": version,
        "dataset": "UCI HAPT",
        "test_size": int(len(y_test)),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "accuracy": round(acc, 4),
        "precision": round(prec, 4),
        "recall": round(rec, 4),
        "f1": round(f1, 4),
        "roc_auc": round(roc_auc, 4),
        "class_names": class_names,
        "confusion_matrix": cm,
        "roc_curve": roc_points,
    }

    metrics_col.insert_one(dict(doc))
    print("eval done, acc:", round(acc, 4), "f1:", round(f1, 4), "auc:", round(roc_auc, 4))
    return doc

