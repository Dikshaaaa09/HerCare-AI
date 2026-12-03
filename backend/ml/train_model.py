from pathlib import Path

DATASET_PATH = Path(__file__).resolve().parent / "data" / "pcos_dataset.csv"


def train_model():
    if not DATASET_PATH.exists():
        raise FileNotFoundError(
            "No dataset found. Place your research CSV at backend/ml/data/pcos_dataset.csv before training."
        )

    print(f"Dataset found at: {DATASET_PATH}")
    print("This script is prepared for a scikit-learn pipeline and model training workflow.")
    print("Configure the feature columns to match the selected research dataset before training.")


if __name__ == "__main__":
    train_model()
