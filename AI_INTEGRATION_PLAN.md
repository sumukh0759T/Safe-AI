# AI integration plan — no training in Phase 1

The new registry has thirteen planned components: balance, radar activity, environmental anomaly, physiological quality, physiological baseline, acoustic classification, speech recognition, conversational intelligence, ToF posture, thermal activity, water anomaly, routine anomaly and multimodal fusion.

Every entry exposes input sources/features, outputs/current scripted prediction, demonstration latency, version, training/deployment/evaluation/dataset state and limitations. Search and state filters work. Real accuracy, precision, recall, F1, confusion matrix and false-alarm metrics remain unavailable. An explicit opt-in example panel labels every displayed metric as demonstration data; its confusion counts are internally consistent with the displayed metrics.

## Historical models

The existing repository includes model-training/conversion scripts, synthetic-data generators, performance documents and embedded model-data headers. They are retained. Historical synthetic holdout scores are not copied into the new registry and are not evidence of medical validity or compatibility with the new load-cell/audio plans. No model artifact was trained, evaluated, flashed or loaded by this implementation.

## Planned evaluation

- Specify the task and classes separately for each component; prefer deterministic/statistical methods where sufficient.
- Acquire representative consented data with sensor quality, placement and operating-condition metadata.
- Define subject/session-separated train/validation/test splits to avoid leakage.
- Track dataset provenance, model/config versions and calibration changes.
- Measure class-specific recall/precision, confusion, false alarms per monitoring hour, missed-event costs, invalid-input handling and latency/resource use.
- Calibrate confidence only with appropriate held-out data. Until then show uncertainty rather than arbitrary percentages.
- Evaluate multimodal behavior under missing, contradictory and stale inputs; do not infer safety from absence of evidence.
- Validate on actual target hardware before claiming deployment. Pi 3 capacity is constrained; large language models and multiple heavy networks are not assumed feasible locally.

## Conversation and safety

The text scripts retrieve current simulated sensor context. They demonstrate assistance, explicit help, safety checks, possible-fall verification, water warning, voluntary measurement guidance and no-response escalation. They do not capture audio or contact external providers.

Production conversation must have an explicit permission/consent design, privacy-preserving audio retention, offline fallback and bounded execution. Language-model output must not override physical interlocks or resolve a safety incident. Emergency notification and resolution remain deterministic, server-authorized actions. No API keys belong in client code.
