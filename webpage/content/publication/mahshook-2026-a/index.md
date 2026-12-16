---
title: 'Auditing machine-learning models and their training data with explainability
  and first-principles verification: application to spin hall conductivity'

# Authors
# A YAML list of author names
# If you created a profile for a user (e.g. the default `admin` user at `content/authors/admin/`),
# write the username (folder name) here, and it will be replaced with their full name and linked to their profile.
authors:
- Mohammed Mahshook
- Rudra Banerjee

# Author notes (such as 'Equal Contribution')
# A YAML list of notes for each author in the above `authors` list
author_notes: []

date: '2026-12-01'

# Date to publish webpage (NOT necessarily Bibtex publication's date).
publishDate: '2026-12-11T09:18:35.735795Z'

# Publication type.
# A single CSL publication type but formatted as a YAML list (for Hugo requirements).
publication_types:
- article-journal

# Publication name and optional abbreviated publication name.
publication: '*Scientific Reports*'
publication_short: ''

doi: 10.1038/s41598-026-82668-3

abstract: 'Machine-learning models for materials properties rest on two assumptions that standard validation never tests: that a
models features reflect the physics of the property rather than accidents of the training distribution, and that the
training labels are themselves correct. We introduce a model-agnostic audit protocol for both, combining SHAP attribution,
counterfactual partial-dependence analysis, and Rashomon-style cross-model verification, with every finding adjudicated by
targeted density functional theory (DFT). Demonstrated on intrinsic spin Hall conductivity using a composition-only Random
Forest, the model needs no relaxed crystal structure, reaching accuracy competitive with structure-aware graph networks
while remaining applicable to the far larger space of compositions for which no structure has been computed. The
_model audit_ reveals that the average _p_-valence descriptor becomes statistically entangled with Pt content --- a
property of the learned representation rather than the physics; DFT confirms the consequence, a Pt-free compound
HgOsPb₂ whose true SHC is nearly four times the prediction. The _data audit_ exposes a thirtyfold error in the
\ce{HfC} training label, inherited undetectably by every black-box model trained on the same data. The protocol audits a
model and its training data for the cost of a few DFT calculations, wherever one element dominates the high-property regime.
'

# Summary. An optional shortened abstract.
summary: ''

tags: []

# Display this page in a list of Featured pages?
featured: false

# Links
url_pdf: ''
url_code: ''
url_dataset: ''
url_poster: ''
url_project: ''
url_slides: ''
url_source: ''
url_video: ''

# Custom links (uncomment lines below)
# links:
# - name: Custom Link
#   url: http://example.org

# Publication image
# Add an image named `featured.jpg/png` to your page's folder then add a caption below.
image:
  caption: ''
  focal_point: ''
  preview_only: false

# Associated Projects (optional).
#   Associate this publication with one or more of your projects.
#   Simply enter your project's folder or file name without extension.
#   E.g. `projects: ['internal-project']` links to `content/project/internal-project/index.md`.
#   Otherwise, set `projects: []`.
projects: []
links:
- name: URL
  url: http://dx.doi.org/10.1038/s41598-026-82668-3
---

Add the **full text** or **supplementary notes** for the publication here using Markdown formatting.
