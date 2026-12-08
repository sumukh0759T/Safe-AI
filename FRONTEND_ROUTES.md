# Frontend routes

Routes use URL hashes, for example `/#/care/overview`. Entering the application starts with explicit demo role selection. Cross-role URLs redirect to the current role's overview. A role switch ends the demo identity but retains the shared in-memory environment.

| Route | Function |
| --- | --- |
| `/care/overview` | Safety, current activity, risk, physiology summary, location availability, timeline |
| `/care/monitor` | Shared-timestamp pressure, presence, thermal, ToF, environmental, water and acoustic monitoring |
| `/care/physiology` | Voluntary measurement demo, contact quality, PPG/HR/SpO₂ trends, history filters, observation notes |
| `/care/emergencies` | Search/filter, evidence, delivery attempts, assignment, acknowledgment, assistance, resolution and closure |
| `/care/profiles` | Fictional profile, caregiver/contact labels, baseline, consent, audio, retention, sensitive visibility and larger text |
| `/care/reports` | Daily/weekly/monthly window selection, dates/location filters, sample summaries, print and JSON export |
| `/admin/overview` | Registry availability, gateway/telemetry summary, services, active incidents |
| `/admin/devices` | Search/filter/sort, validated registration, edit, module/location assignment, enable/disable, diagnostics export |
| `/admin/modules/1` | Four load cells, centre of pressure, load-transfer history and calibration metadata |
| `/admin/modules/2` | Radar presence/stillness and simulated GSM attempts/status |
| `/admin/modules/3` | Ambient, relative gas, optical reference and voluntary physiological signals |
| `/admin/modules/4` | Acoustic waveform/spectrogram, audio pipeline and privacy |
| `/admin/modules/5` | Three ToF distances/history, 8×8 thermal, water safety and emergency audio state |
| `/admin/gateway` | CPU/RAM/storage/temperature, services, time synchronization and architecture diagram |
| `/admin/configuration` | Calibration target/reference/offset form and version history |
| `/admin/access` | Fictional users, role editing, session revocation, permissions, emergency-access request audit |
| `/admin/intelligence` | Thirteen planned components, state/search filters, predictions, metadata and opt-in example evaluation |
| `/{care,admin}/fusion` | Contributions, evidence relationships, deterministic rule and human resolution explanation |
| `/{care,admin}/forensics` | Incident library/filter, synchronized replay/scrubbing/speed, evidence kinds and report export |
| `/{care,admin}/conversation` | Seven text scripts, transcript, intent, sensor context, mute state, interruption and session audit |

Every page shares the simulation controller, location selection and theme. Suite 02 is intentionally offline. Unknown routes redirect rather than rendering a placeholder. Forms and operations mutate only demo state; unavailable integrations are stated in the page.
