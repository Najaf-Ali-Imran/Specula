"""Run all 5 stages of the HAPT AI pipeline in order."""

from pipeline.gather import gather_data
from pipeline.clean import clean_data
from pipeline.features import make_features
from pipeline.model import train_model
from pipeline.evaluate import eval_model


def main():
    rows, labels_map = gather_data()
    clean_df = clean_data(rows, labels_map)
    X_train_t, X_test_t, y_train, y_test, X_test_raw = make_features(clean_df)
    clf, bundle = train_model(X_train_t, y_train, X_test_raw, y_test, labels_map)
    eval_model(clf, X_test_t, y_test, labels_map, version=bundle["version"])


if __name__ == "__main__":
    main()

