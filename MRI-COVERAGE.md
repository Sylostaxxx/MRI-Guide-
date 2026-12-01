# MRI and 3D anatomy coverage

The [Body Region Library](https://sylostaxxx.github.io/MRI-Guide-/) uses [atlas-coverage.js](atlas-coverage.js) to track 49 targets. The current release has 23 distinct MRI volumes. Nineteen targets have a relevant acquisition or atlas, 14 have partial or shared coverage, and 16 lack usable imaging. Many entries have only one acquisition. Complete protocols, verified overlays and graded questions are counted separately.

## December regional MRI expansion

Fifteen complete **source series** were added without cropping, interpolation, or intensity remapping. Acquisitions with anatomically limited fields of view are marked partial. The data are from Jakob Wasserthal and Tugba Akinci D’Antonoli, University Hospital of Basel, [TotalSegmentator MRI v1.0.0](https://doi.org/10.5281/zenodo.11367005), under [CC BY-NC-SA 2.0](https://creativecommons.org/licenses/by-nc-sa/2.0/). This is the license attached to the exact v1.0.0 record. The source catalog marks all selected cases as originating with University Hospital Basel. Teaching derivatives retain the same terms.

| Region | Source series | Acquired slices | Viewer coverage |
| --- | --- | --- | --- |
| Shoulder | s0058 | 35 | Near-axial |
| Upper arm | s0072 | 23 | Near-coronal; distal arm |
| Elbow | s0076 | 29 | Near-axial |
| Forearm | s0140 | 36 | Near-axial |
| Wrist | s0069 | 20 | Near-coronal |
| Hand and fingers | s0078 | 74 | Near-axial |
| Thoracic spine | s0088 | 15 | Near-sagittal; full vertebral numbering not reviewed |
| Sacrum and SI | s0137 | 18 | Near-sagittal; limited |
| Hip and pelvis | s0217 | 46 | Near-axial; hip-focused |
| Thigh | s0085 | 41 | Near-axial |
| Lower leg | s0057 | 31 | Near-axial |
| Ankle | s0091 | 27 | Near-coronal, includes part of hindfoot |
| Chest | s0202 | 34 | Coronal; limited organ-specific coverage |
| Breast | s0066 | 42 | Axial; one source acquisition |
| Abdomen | s0219 | 86 | Axial; liver and kidneys in the acquired field |

Each manifest includes source case, licensed source link, download SHA-256, source SHA-256, dimensions, sform, closest acquired plane, acquisition code and source echo time. Metadata omit patient header fields. Alternate views are native voxel-plane reformats. Sequence weighting, contrast preparation and dedicated organ protocols remain unverified. No new masks or graded markers were enabled for these 15 series. Existing registry image coverage remains 24 MRI questions, including 19 with source-derived markers. Existing labeled MRI quizzes remain available.

## BodyParts3D and games

The [3D Anatomy Arcade](https://sylostaxxx.github.io/MRI-Guide-/anatomy-3d.html) uses 460 named FMA structure mappings from [BodyParts3D 4.0](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/), published by the Database Center for Life Science under [CC BY 4.0](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html). The pack counts below are original mesh elements per system. Some elements belong to multiple named anatomical structures. The viewer retains one native coordinate frame, and the generated manifest records source archive hashes, attribution and modifications. Three.js r169 is vendored under MIT. Z-Anatomy was evaluated as another source. This release uses the upstream BodyParts3D files directly.

| System | Selectable names | Mesh elements in pack | Outstanding coverage |
| --- | ---: | ---: | --- |
| Skeletal | 241 | 206 | Detailed articular surfaces and finer landmarks |
| Muscular | 85 | 90 | Additional hand and foot muscles, attachments, innervation |
| Nervous | 24 | 32 | Complete cranial nerves, plexuses, peripheral nerves and labyrinth |
| Cardiovascular | 68 | 229 | Full valves, cerebral venous sinuses and vessel territories |
| Respiratory | 10 | 284 | Nasal cavity, pharynx and complete airway levels |
| Digestive | 12 | 124 | Complete biliary, bowel and oral detail |
| Urinary | 6 | 6 | Cortex, medulla, pyramids and calyces |
| Endocrine | 4 | 4 | Additional gland subdivisions and endocrine-specific tissue detail |
| Lymphatic and immune | 2 | 3 | Node chains, lymphatic vessels and ducts |
| Reproductive | 7 | 7 | Female anatomy and remaining male structures |
| Integumentary | 1 | 1 | Skin layers, glands, follicles and sensory receptors |

The games use raycast selection or exact normalized name and source alias matching. Find It, Name It, Speed Run and Layer Challenge share the currently visible model scope. 3D to MRI has two source-checked targets, the left thalamus and left atrium. These use existing arrowed registry rasters and scrollable MRI links. The generic source model and clinical images are separate specimens. There is no spatial registration.

All 11 packs are separately downloadable and hash-verified, about 20 MB combined. The viewer saves visibility settings, supports combined layers, pan, rotation, zoom and regional focus. Questions are generated from source structure IDs rather than added to the text registry bank. Attempts use the existing StudyStore and Review routines, including hint-assisted recall, Trouble Questions and resume. The two matched structures share their MRI note and bookmark keys. Dedicated structure teaching text and source aliases cover a subset, with source names and region information available for the remaining targets. Direct 3D flashcard integration and independent anatomic review of all game targets remain open.

## Earlier scrollable acquisitions

| Library entry | Study and format | Source, rights, and validation | Labels and quizzes |
| --- | --- | --- | --- |
| IAC / CPA | 384 × 384 × 80 axial 3D T2, native 0.547 × 0.547 × 1.5 mm. NIfTI pack, 15.6 MB. | [TCIA Vestibular-Schwannoma-SEG](https://doi.org/10.7937/TCIA.9YTJ-5Q73), CC BY 4.0. TCIA SeriesDescription identifies `t2_ci3d_tra_1.5mm_v1` and 80 images. The pinned NIfTI conversion was checked against that record and reoriented into RAS+ without interpolation. | Source contours for one cochlea and the schwannoma. No nerve-branch labels. No new graded quiz. |
| Lumbar spine | 120 × 366 × 543 RAS+ voxels, 0.9 × 0.469 × 0.469 mm; native-grid crop of sagittal T2 SPACE. NIfTI pack, 25.9 MB. | [SPIDER, release 10159290](https://zenodo.org/records/10159290), CC BY 4.0. Extracted matched MetaImage members from the published archives via HTTP ranges. Used SimpleITK's physical geometry and preserved all labeled voxels and surrounding margins. | Fifteen original source labels for vertebrae, discs and canal. Indices are relative to the lowest lumbar vertebra. No new graded quiz. |
| Prostate | 320 × 320 × 15 oblique axial T2, approximately 0.6 × 0.6 × 4.0 mm. NIfTI pack, 2.8 MB. | [Medical Segmentation Decathlon Task05](https://medicaldecathlon.com/), CC BY-SA 4.0. Selected the complete T2 channel from the paired published volume via a pinned mirror and kept native spacing and obliquity. | Peripheral and transition-zone masks. Orthogonal voxel-plane views have limited detail. No new graded quiz. |
| Intracranial MRA | Previously bundled processed MRA demonstration. | [NiiVue demo images](https://github.com/niivue/niivue-demo-images/blob/main/README.md#licenses), CC BY-NC 4.0. Routes now open the main atlas with the near-RAS affine and single slices. The previous projection and scan notes remain reachable. | No source vessel labels or acquisition-sequence details. |

Both image and mask hashes, source-member hashes, acquisition details, orientation, rights and label IDs are recorded in the individual pack manifests. The derivatives have clean NIfTI headers without patient fields. In-mask label anchors were checked against source-published masks after conversion. Visual review checked that the selected anatomy is visible in representative source slices. Independent validation for new graded identifications is still pending.

The three new acquisitions download individually. Only metadata and small previews are in the app shell. The shared viewer verifies downloaded file sizes and SHA-256 digests, supports saving and deleting offline packs, and uses the existing zoom, pan, windowing, notes and annotations. Existing MRI, quiz banks and note keys remain in place. Unlabeled MRA exposes no layers or graded identification tools.

## Remaining work

Missing MRI targets include dedicated cranial nerves, orbits, pituitary, sinuses, face and skull base, MRV, neck, midfoot, forefoot and toes, whole foot, pancreas, adrenals, MRCP, female pelvis, superficial soft tissues and specialized examinations. The live coverage list identifies the 14 partial targets and their actual source packs. Complete multisequence protocols, new manually reviewed masks and additional MRI questions remain separate work.

The [NYU fastMRI catalog](https://datacatalog.med.nyu.edu/dataset/10389) describes institution- and use-specific access and was excluded from redistribution. [UCSD-VS-Longitudinal](https://www.cancerimagingarchive.net/collection/ucsd-vs-longitudinal/), MosaicMRI and NCI Imaging Data Commons remain useful candidates or discovery sources. Source licenses are checked per release and case. Full mature anatomical structure coverage, complete female and microscopic models, in-workspace registered comparisons and physical iPad/Pencil validation remain open.
