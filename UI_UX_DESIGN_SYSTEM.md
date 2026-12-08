# UI / UX design system

SafeBath uses a restrained botanical palette: warm white surfaces, soft sage summaries, deep green actions and fine neutral borders. The care workspace leads with occupant safety and a plain-language explanation; the administrator workspace exposes modules, services and model provenance.

## Foundations

- Theme tokens: `--bg`, `--surface`, `--surface-soft`, `--text`, `--muted`, `--border`, `--accent`, `--accent-soft` and `--sidebar` in `src/styles.css`.
- System typography: Inter if already installed, then Segoe UI and Arial. No remote font request.
- Heading hierarchy: one page h1, card h2 and subsection h3. Body labels, helper text and metadata use deliberate secondary sizes; care accessibility preference enlarges the interface.
- Layout: 238px desktop navigation; bounded workspace; 17–23px grid gaps; 6–10px component radii. Mobile navigation is collapsible and sensor grids stack.
- States: normal uses green; caution amber; high risk/emergency terracotta; unknown muted slate. Text labels accompany color. Open incidents get a persistent banner independent of current risk.

## Visualization semantics

- Measured values, inferred posture/activity and system actions are explicitly labeled.
- Four pressure corners use canonical front-left/front-right/rear-left/rear-right order. The marker is estimated centre of pressure, not tracked body position.
- Thermal raw view has exactly 64 tiles; smoothed display adds no measurement resolution. Values, temperature scale and warm-region centroid remain tied to the source frame.
- ToF displays three independent beams. Radar indicates presence and motion intensity without inventing coordinates.
- Waveform, spectrogram and PPG are synthesized, labeled as such and never captured from a microphone or person.
- Charts render gaps for missing values; unknown risk is not plotted as zero. A single valid sample has a visible marker.

## Interaction and accessibility

Native inputs, labels, required/min/max constraints, accessible names, visible focus rings, skip-to-content link, native dialog focus containment/Escape behavior and text status indicators support keyboard use. Reduced-motion media rules disable transitions and animations. No visual effect is required to understand emergency state. Dialogs restore focus to their invoking controls.

Print styles remove navigation and controls and label reports as simulated. Light/dark themes and a 390px mobile viewport are covered by browser tests and screenshot review. This is not a claim of a completed WCAG certification or assistive-technology audit.
