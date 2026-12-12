# WasteIntel AI — Research & Data Sources Tracker

> **Important Separation Policy:**  
> Live platform metrics served by `/api/v1/wasteintel/analytics/` (`data_scope: "LIVE_PLATFORM_DB"`) are computed **strictly from live TRASHOOD database records**. External Kaggle datasets, municipal statistics, and future ML benchmarks listed below are **never mixed** into live platform counts or payouts.

---

## 1. Waste Image Classification Datasets (Planned)

| Source / Dataset | URL / Reference | License | Download Status | Integration Status | Planned Use |
|---|---|---|---|---|---|
| TrashNet (Gary Thung) | https://github.com/garythung/trashnet | MIT | Not downloaded | Planned (Phase 2) | Baseline training/evaluation for glass, paper, cardboard, plastic, metal, trash |
| Garbage Classification (Kaggle - Asdasdasasdas) | https://www.kaggle.com/datasets/asdasdasasdas/garbage-classification | Open / Kaggle Dataset Terms (verify before commercial use) | Not downloaded | Planned (Phase 2) | Fine-tuning multi-class waste vision classifier |
| Waste Classification Data (Kaggle - Techsash) | https://www.kaggle.com/datasets/techsash/waste-classification-data | ODbL / Kaggle Dataset Terms | Not downloaded | Planned (Phase 2) | Organic vs. Recyclable binary pre-filter |
| E-Waste / Electronic Scrap Datasets | Kaggle / Open Images subsets | Verify per-dataset license | Not downloaded | Planned (Phase 2) | Improve `e-waste` and `textiles` recall |

---

## 2. Indian Municipal & Regional Waste Statistics (Planned)

| Source / Report | URL / Reference | License / Access | Download Status | Integration Status | Planned Use |
|---|---|---|---|---|---|
| CPCB Annual Report on Solid Waste Management | https://cpcb.nic.in/annual-report.php | Public Government Publication (India) | Not downloaded | Planned (Phase 2) | State-wise & city-wise waste generation baselines (kept separate from live DB) |
| MoHUA Swachh Bharat Mission (Urban) Dashboards | https://sbmurban.org/ | Public Government Portal | Not downloaded | Planned (Phase 2) | Municipal processing & segregation benchmarks |
| CPCB E-Waste & Plastic Waste Annual Reports | https://cpcb.nic.in/ | Public Government Publication (India) | Not downloaded | Planned (Phase 2) | Regional plastic and e-waste recovery context |

---

## 3. Model & Inference Architecture Status

| Component | Current Status | Notes |
|---|---|---|
| Live Vision Provider (`apps/wasteintel/services/vision.py`) | Implemented (API-ready) | Uses `GEMINI_API_KEY` or `OPENAI_API_KEY` from environment variables; no keys hardcoded. |
| Demo Fallback (`apps/wasteintel/services/vision.py`) | Implemented & Labelled | Deterministic heuristic fallback marked `analysis_mode: "DEMO_FALLBACK"` and `is_ai_fallback: true`. Never masquerades as real AI. |
| Custom Trained Waste Classifier | Not yet trained | Modular hook in `apps/wasteintel/services/vision.py` ready to swap in local/hosted model weights after dataset evaluation. |
| Waste Generation Prediction Model | Not yet trained | Planned in a separate research/forecasting module fed by historical `WasteSubmission` + municipal stats. |
