"""CLI entry point for VisionX AI Engine (image, video, or webcam detection)."""

import argparse
import json
from pathlib import Path

import cv2

from app.core.config import EngineConfig
from app.detection.detector import DetectionEngine
from app.detection.model_manager import ModelManager
from app.detection.video_processor import VideoProcessor
from app.preprocessing.image_processor import ImageProcessor
from app.tracking.tracker import ObjectTracker


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="VisionX AI Engine CLI")
    parser.add_argument("--source", required=True, help="Image path, video path, or 'webcam'")
    parser.add_argument("--output", default=None, help="Optional path to save annotated output")
    parser.add_argument("--conf", type=float, default=None, help="Confidence threshold")
    parser.add_argument("--imgsz", type=int, default=None, help="Input image size")
    parser.add_argument("--onnx", action="store_true", help="Use ONNX Runtime backend")
    return parser.parse_args()


def run_webcam(engine: DetectionEngine, conf: float | None, imgsz: int | None) -> None:
    """Run live webcam detection & ByteTrack tracking when a camera is available."""
    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        raise RuntimeError("No webcam device available at index 0.")

    tracker = ObjectTracker(model_manager=engine.model_manager, config=engine.config)
    print("Press 'q' to quit webcam stream.")
    try:
        while True:
            ret, frame = cap.read()
            if not ret:
                break
            objects = tracker.track_frame(frame, conf=conf, imgsz=imgsz)
            annotated = ImageProcessor.draw_detections(frame, objects)
            cv2.imshow("VisionX Live Detection", annotated)
            if cv2.waitKey(1) & 0xFF == ord("q"):
                break
    finally:
        cap.release()
        cv2.destroyAllWindows()


def main() -> None:
    args = parse_args()
    config = EngineConfig(use_onnx=args.onnx)
    manager = ModelManager(config)
    manager.initialize()
    engine = DetectionEngine(model_manager=manager, config=config)

    if args.source.lower() == "webcam":
        run_webcam(engine, args.conf, args.imgsz)
        return

    src_path = Path(args.source)
    if not src_path.exists():
        raise FileNotFoundError(f"Source not found: {src_path}")

    video_exts = {".mp4", ".avi", ".mov", ".mkv", ".webm"}
    if src_path.suffix.lower() in video_exts:
        processor = VideoProcessor(model_manager=manager, config=config)
        result = processor.process_video(
            src_path,
            output_path=args.output,
            conf=args.conf,
            imgsz=args.imgsz,
        )
        print(result.model_dump_json(indent=2, exclude={"frames"}))
    else:
        img = ImageProcessor.load_from_path(src_path)
        result, annotated = engine.detect_image(
            img,
            conf=args.conf,
            imgsz=args.imgsz,
            source=src_path.name,
            include_annotated_image=False,
            use_onnx=args.onnx,
        )
        if args.output:
            out_path = Path(args.output)
            out_path.parent.mkdir(parents=True, exist_ok=True)
            cv2.imwrite(str(out_path), annotated)
        print(json.dumps(result.model_dump(mode="json"), indent=2))


if __name__ == "__main__":
    main()
