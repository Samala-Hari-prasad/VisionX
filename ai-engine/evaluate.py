"""Model evaluation script reporting Precision, Recall, mAP50, and mAP50-95."""

import argparse
import json
from pathlib import Path
from ultralytics import YOLO

from app.core.logging import get_logger


logger = get_logger("visionx.evaluate")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Evaluate YOLO11 model on a validation dataset")
    parser.add_argument("--model", type=str, default="ai-engine/weights/yolo11n.pt", help="Model weights path")
    parser.add_argument("--data", type=str, required=True, help="Path to dataset data.yaml")
    parser.add_argument("--imgsz", type=int, default=640, help="Evaluation image size")
    parser.add_argument("--device", type=str, default="cpu", help="Device (cpu, 0, etc.)")
    parser.add_argument("--output", type=str, default="ai-engine/runs/eval_metrics.json", help="Metrics JSON output")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    data_yaml = Path(args.data)
    if not data_yaml.exists():
        raise FileNotFoundError(f"Dataset YAML not found: {data_yaml}")

    model_path = Path(args.model)
    model = YOLO(str(model_path) if model_path.exists() else model_path.name)

    logger.info(f"Evaluating {args.model} on {data_yaml}...")
    val_results = model.val(
        data=str(data_yaml.resolve()),
        imgsz=args.imgsz,
        device=args.device,
        verbose=False,
    )

    metrics = {
        "model": args.model,
        "dataset": str(data_yaml),
        "precision": round(float(val_results.box.mp), 4),
        "recall": round(float(val_results.box.mr), 4),
        "map50": round(float(val_results.box.map50), 4),
        "map50_95": round(float(val_results.box.map), 4),
    }

    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)

    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
