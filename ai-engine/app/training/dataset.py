"""Dataset validation, YOLO annotation verification, and YAML configuration utilities."""

from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional
import yaml


@dataclass
class DatasetReport:
    """Validation summary for a YOLO-format dataset directory."""

    root: Path
    yaml_path: Path
    train_images: int
    val_images: int
    train_labels: int
    val_labels: int
    classes: Dict[int, str]
    missing_labels: List[str]
    is_valid: bool


class DatasetValidator:
    """Validates YOLO dataset directory layout, image/label pairs, and data.yaml."""

    IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}

    @classmethod
    def validate(cls, dataset_dir: str | Path, yaml_file: Optional[str | Path] = None) -> DatasetReport:
        root = Path(dataset_dir)
        if not root.exists():
            raise FileNotFoundError(f"Dataset directory does not exist: {root}")

        yaml_path = Path(yaml_file) if yaml_file else root / "data.yaml"
        if not yaml_path.exists():
            raise FileNotFoundError(f"Dataset YAML config not found: {yaml_path}")

        with yaml_path.open("r", encoding="utf-8") as f:
            cfg = yaml.safe_load(f) or {}

        names_raw = cfg.get("names", {})
        if isinstance(names_raw, list):
            classes = {i: str(n) for i, n in enumerate(names_raw)}
        elif isinstance(names_raw, dict):
            classes = {int(k): str(v) for k, v in names_raw.items()}
        else:
            classes = {}

        train_imgs = cls._list_images(root / "images" / "train")
        val_imgs = cls._list_images(root / "images" / "val")
        train_lbls = cls._list_labels(root / "labels" / "train")
        val_lbls = cls._list_labels(root / "labels" / "val")

        missing: List[str] = []
        for img in train_imgs:
            lbl = root / "labels" / "train" / f"{img.stem}.txt"
            if not lbl.exists():
                missing.append(str(lbl))
        for img in val_imgs:
            lbl = root / "labels" / "val" / f"{img.stem}.txt"
            if not lbl.exists():
                missing.append(str(lbl))

        is_valid = len(train_imgs) > 0 and len(val_imgs) > 0 and len(classes) > 0
        return DatasetReport(
            root=root,
            yaml_path=yaml_path,
            train_images=len(train_imgs),
            val_images=len(val_imgs),
            train_labels=len(train_lbls),
            val_labels=len(val_lbls),
            classes=classes,
            missing_labels=missing,
            is_valid=is_valid,
        )

    @classmethod
    def _list_images(cls, directory: Path) -> List[Path]:
        if not directory.exists():
            return []
        return [p for p in directory.iterdir() if p.is_file() and p.suffix.lower() in cls.IMAGE_EXTS]

    @staticmethod
    def _list_labels(directory: Path) -> List[Path]:
        if not directory.exists():
            return []
        return [p for p in directory.iterdir() if p.is_file() and p.suffix.lower() == ".txt"]

    @staticmethod
    def create_sample_dataset(target_dir: str | Path) -> Path:
        """Create a minimal synthetic YOLO dataset (images + labels + data.yaml) for pipeline verification."""
        import cv2
        import numpy as np

        root = Path(target_dir)
        for split in ("train", "val"):
            (root / "images" / split).mkdir(parents=True, exist_ok=True)
            (root / "labels" / split).mkdir(parents=True, exist_ok=True)

            for idx in range(4 if split == "train" else 2):
                img = np.full((320, 320, 3), 30, dtype=np.uint8)
                # Draw a bright rectangle representing a synthetic object
                cv2.rectangle(img, (80, 80), (220, 220), (200, 140, 40), -1)
                cv2.imwrite(str(root / "images" / split / f"sample_{idx}.jpg"), img)
                # YOLO format: class_id cx cy w h (normalized)
                with (root / "labels" / split / f"sample_{idx}.txt").open("w", encoding="utf-8") as lf:
                    lf.write("0 0.46875 0.46875 0.4375 0.4375\n")

        yaml_path = root / "data.yaml"
        data_cfg = {
            "path": str(root.resolve()),
            "train": "images/train",
            "val": "images/val",
            "names": {0: "object"},
        }
        with yaml_path.open("w", encoding="utf-8") as f:
            yaml.safe_dump(data_cfg, f, sort_keys=False)

        return yaml_path
