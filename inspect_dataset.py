from pathlib import Path
import pandas as pd

# Locate the dataset folder
project_dir = Path(__file__).parent
dataset_dir = project_dir / "dataset"

csv_files = list(dataset_dir.glob("*.csv"))

if not csv_files:
    raise FileNotFoundError(
        f"No CSV file found in {dataset_dir}"
    )

csv_path = csv_files[0]
df = pd.read_csv(csv_path)

print("\n========== DATASET INFORMATION ==========")
print("File:", csv_path.name)
print("Rows:", df.shape[0])
print("Columns:", df.shape[1])

print("\n========== COLUMN NAMES ==========")
for column in df.columns:
    print(repr(column))

print("\n========== FIRST FIVE ROWS ==========")
print(df.head().to_string())

print("\n========== MISSING VALUES ==========")
print(df.isnull().sum().to_string())

print("\n========== DUPLICATE ROWS ==========")
print("Exact duplicates:", df.duplicated().sum())

print("\n========== DATA TYPES ==========")
print(df.dtypes.to_string())

print("\n========== POSSIBLE TARGET COLUMNS ==========")
for column in df.columns:
    if any(word in column.lower() for word in [
        "diagnos", "pcos", "pcod", "target", "label"
    ]):
        print(f"\nColumn: {column}")
        print(df[column].value_counts(dropna=False).to_string())

print("\n========== INSPECTION COMPLETE ==========")