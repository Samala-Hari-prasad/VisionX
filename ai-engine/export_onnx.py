"""Export YOLO11 PyTorch model to ONNX and benchmark PyTorch vs ONNX Runtime."""

import argparse
import json
from pathlib import Path

from app.core.config import EngineConfig
from app.core.logging import get_logger
from app.detection.model_manager import ModelManager
from app.evaluation.benchmark import InferenceBenchmark


logger = get_logger("visionx.export_onnx")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Export YOLO11 to ONNX and run benchmark")
    parser.add_argument("--model", type=str, default="ai-engine/weights/yolo11n.pt", help="PyTorch .pt weights")
    parser.add_argument("--onnx-out", type=str, default="ai-engine/weights/yolo11n.onnx", help="Target .onnx path")
    parser.add_argument("--imgsz", type=int, default=640, help="Export input size")
    parser.add_argument("--runs", type=int, default=10, help="Benchmark runs")
    parser.add_argument("--benchmark-out", type=str, default="ai-engine/runs/benchmark.json", help="Benchmark JSON")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    config = EngineConfig(
        model_path=args.model,
        onnx_model_path=args.onnx_out,
        image_size=args.imgsz,
    )
    manager = ModelManager(config)
    yolo = manager.load_pytorch_model(args.model)

    logger.info(f"Exporting {args.model} to ONNX (imgsz={args.imgsz})...")
    exported_path = Path(yolo.export(format="onnx", imgsz=args.imgsz, simplify=True))
    target_path = Path(args.onnx_out)
    target_path.parent.mkdir(parents=True, exist_ok=True)
    if exported_path.resolve() != target_path.resolve():
        exported_path.replace(target_path)
    logger.info(f"ONNX model saved to {target_path}")

    bench = InferenceBenchmark(config)
    results = bench.compare(runs=args.runs, warmup_runs=3, image_size=args.imgsz)
    payload = [r.model_dump(mode="json") for r in results]

    out_file = Path(args.benchmark_out)
    out_file.parent.mkdir(parents=True, exist_ok=True)
    with out_file.open("w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)

    print(json.dumps(payload, indent=2))


if __name__ == "__main__":
    main()
