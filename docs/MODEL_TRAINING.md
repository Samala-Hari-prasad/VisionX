# Model Training, Evaluation & ONNX Export

## 1. Dataset Format (YOLO)

```text
dataset/
├── data.yaml
├── images/
│   ├── train/
│   └── val/
└── labels/
    ├── train/
    └── val/
```

`DatasetValidator` (`ai-engine/app/training/dataset.py`) verifies image/label pairing and `data.yaml` class definitions before training begins.

## 2. Training

```bash
python ai-engine/train.py --data path/to/data.yaml --epochs 20 --imgsz 640 --batch 8 --device cpu
```

To test the pipeline with a synthetic sample dataset:

```bash
python ai-engine/train.py --init-sample --epochs 1 --imgsz 320 --batch 2
```

## 3. Evaluation

```bash
python ai-engine/evaluate.py --model ai-engine/weights/yolo11n.pt --data ai-engine/datasets/sample/data.yaml
```

Outputs `precision`, `recall`, `map50`, and `map50_95` to `ai-engine/runs/eval_metrics.json`.

## 4. ONNX Export & Benchmarking

```bash
python ai-engine/export_onnx.py --model ai-engine/weights/yolo11n.pt --onnx-out ai-engine/weights/yolo11n.onnx --runs 10
```
