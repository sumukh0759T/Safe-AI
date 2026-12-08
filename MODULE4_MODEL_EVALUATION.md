# Module 4 model review and deployment decision

Reviewed 8 December 2026. No benchmark has been run on the SafeBath Raspberry Pi, laptop or bathroom microphone. The following is a deployment fit review from model cards and documentation, not measured SafeBath performance.

## Speech emotion recognition

| Candidate | Evidence from publisher | Fit and current decision |
| --- | --- | --- |
| SpeechBrain `emotion-recognition-wav2vec2-IEMOCAP` | English wav2vec2-base classifier trained on IEMOCAP; 378 MB checkpoint; model card labels Apache-2.0 and reports 78.7% accuracy (75.3 average) on its IEMOCAP test data. It expects mono 16 kHz and warns that performance on other datasets is not warranted. | Do not run on Raspberry Pi 3: 378 MB weights plus PyTorch/SpeechBrain runtime compete with gateway RAM and CPU. Candidate only for laptop-hosted inference after reviewing IEMOCAP dataset usage terms and validating with consented, representative bathroom speech. No emotion class set is enabled in this repository. |
| MFCC/log-mel lightweight classifier | Lower compute is plausible, but no compatible pretrained weights, licensing record or validated target-domain model was identified for this build. | Do not present features or hand-authored rules as affect inference. Needs a separately collected, consented, language/noise-balanced dataset and held-out evaluation before training/deployment. |

SpeechBrain's publisher reports the IEMOCAP test-set number; it is not a SafeBath accuracy estimate. Its actual label set and model output mapping must be read from the pinned label encoder before enabling the provider configuration. The HTTP provider currently returns `unknown` unless an operator supplies a reviewed HTTPS model endpoint, model version and exact allowed labels. This interface validates returned labels and treats scores as uncalibrated values. It does not claim Kannada or Hindi performance.

## Acoustic event recognition

| Candidate | Evidence from publisher | Fit and current decision |
| --- | --- | --- |
| MediaPipe Audio Classifier YAMNet TFLite | Published `yamnet.tflite` is 4.1 MB, takes 15,600 float32 samples at 16 kHz (975 ms), and produces scores for 521 AudioSet labels. Model card lists Apache-2.0 for the model and AudioSet attribution terms for labels/data. | Small enough to evaluate as an on-device Pi 3 candidate, but size alone does not establish inference latency, RAM, noise robustness or safety usefulness. Keep it off the live Pi until those are measured. |
| Laptop-hosted YAMNet | Same pretrained event model and label mapping; a laptop can host the separately configured HTTPS provider. | Preferred first evaluation target. Map only actual AudioSet labels to dashboard terms after inspecting the label list; do not assert that “scream”, “running water” or “impact” are reliably separated without measured confusion results. |

The live gateway currently runs only transparent experimental rules (silence / possible impact / unknown) when no acoustic model endpoint is configured. A replaceable `AcousticEventProvider` and separate remote provider are present. There is no YAMNet binary in this repository and no pretrained acoustic prediction is shown by default. Acoustic events never trigger or clear the emergency state by themselves.

## Resource and safety gates before enabling either model

1. Pin and review model, library, model-card and dataset licenses and label mappings.
2. Measure cold start, resident memory, average/95th percentile inference latency and dropped frames on the selected device while the gateway and emergency API are under load.
3. Evaluate with consented target microphones, running water, bathroom reverberation, quiet speech, varied speakers and each supported language; report class-specific confusion and unknown/poor-signal rejection.
4. Keep unknown, insufficient speech, poor signal and model unavailable states; do not derive an emergency decision from affect or a single event score.
5. Obtain explicit session consent before remote audio inference. Raw audio remains transient and is not persisted by this service.

### References

- [SpeechBrain IEMOCAP model card](https://huggingface.co/speechbrain/emotion-recognition-wav2vec2-IEMOCAP)
- [SpeechBrain model checkpoint size and license](https://huggingface.co/speechbrain/emotion-recognition-wav2vec2-IEMOCAP/tree/main)
- [MediaPipe YAMNet TFLite model card](https://huggingface.co/litert-community/MediaPipe-AudioClassifier-YAMNet)
- [TensorFlow YAMNet description and AudioSet class scope](https://github.com/tensorflow/models/blob/master/research/audioset/yamnet/README.md)
