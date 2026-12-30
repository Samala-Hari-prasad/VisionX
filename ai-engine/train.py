"""Custom YOLO11 training pipeline with dataset validation and checkpoint saving."""

import argparse
import json
from pathlib import Path
from ultralytics import YOLO

from app.core.logging import get_logger
from app.training.dataset import DatasetValidator


logger = get_logger("visionx.train")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train YOLO11 on a custom YOLO dataset")
    parser.add_argument("--data", type=str, default="ai-engine/datasets/sample/data.yaml", help="Path to data.yaml")
    parser.add_argument("--model", type=str, default="ai-engine/weights/yolo11n.pt", help="Base YOLO11 weights")
    parser.add_argument("--epochs", type=int, default=10, help="Number of training epochs")
    parser.add_argument("--imgsz", type=int, default=640, help="Training image size")
    parser.add_argument("--batch", type=int, default=8, help="Batch size")
    parser.add_argument("--device", type=str, default="cpu", help="Device (cpu, 0, etc.)")
    parser.add_argument("--project", type=str, default="ai-engine/runs/train", help="Output directory")
    parser.add_argument("--name", type=str, default="visionx_exp", help="Experiment name")
    parser.add_argument("--init-sample", action="store_true", help="Create a synthetic sample dataset if missing")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    data_yaml = Path(args.data)

    if args.init_sample and not data_yaml.exists():
        logger.info(f"Generating synthetic sample dataset at {data_yaml.parent}")
        DatasetValidator.create_sample_dataset(data_yaml.parent)

    report = DatasetValidator.validate(data_yaml.parent, yaml_file=data_yaml)
    logger.info(
        f"Dataset validated: train={report.train_images} imgs, val={report.val_images} imgs, classes={report.classes}"
    )
    if not report.is_valid:
        raise RuntimeError(f"Dataset at {report.root} is invalid or empty.")

    base_model = Path(args.model)
    model_ref = str(base_model) if base_model.exists() else base_model.name
    model = YOLO(model_ref)

    project_dir = Path(args.project).resolve()
    project_dir.mkdir(parents=True, exist_ok=True)

    logger.info(f"Starting YOLO11 training: epochs={args.epochs}, imgsz={args.imgsz}, device={args.device}")
    results = model.train(
        data=str(data_yaml.resolve()),
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=args.batch,
        device=args.device,
        project=str(project_dir),
        name=args.name,
        exist_ok=True,
    )

    metrics = {}
    if hasattr(results, "results_dict") and isinstance(results.results_dict, dict):
        metrics = {k: round(float(v), 4) for k, v in results.results_dict.items()}

    summary_path = Path(args.project) / args.name / "training_summary.json"
    summary_path.parent.mkdir(parents=True, exist_ok=True)
    with summary_path.open("w", encoding="utf-8") as f:
        json.dump(
            {
                "base_model": model_ref,
                "dataset": str(data_yaml),
                "epochs": args.epochs,
                "imgsz": args.imgsz,
                "metrics": metrics,
            },
            f,
            indent=2,
        )
    logger.info(f"Training complete. Summary saved to {summary_path}")


if __name__ == "__main__":
    main()
