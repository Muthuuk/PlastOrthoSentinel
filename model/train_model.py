"""
train_model.py - fits and checks the PlastOrthoSentinel spine models on open data,
then writes js/weights.js for the web app.

Vertebral column data (Berthonnaud et al., 2005; donated to the UCI Machine Learning
Repository by Barreto and da Rocha Neto, CC BY 4.0): 310 people, each described by six
measurements of the pelvis and lower spine taken from a side-view X-ray.

  1. Spine model - normal versus abnormal (disc hernia or spondylolisthesis).
  2. Spine type model - among abnormal spines, spondylolisthesis (one vertebra slipped
     forward) versus disc hernia. Used to pick the matching care pathway.

There is no suitable open dataset for plastic surgery outcomes, so the plastic surgery
tools use published rules and checklists only. Age and sex are not recorded in this data,
so no fairness breakdown is possible: the model card says so.
Run:  python model/train_model.py
"""
import argparse, os, sys
import pandas as pd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from train_common import fit_model, write_js

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
LABELS = {"pelvic_incidence": "Pelvic incidence (per degree)", "pelvic_tilt": "Pelvic tilt (per degree)",
          "lumbar_lordosis_angle": "Lumbar lordosis angle (per degree)", "sacral_slope": "Sacral slope (per degree)",
          "pelvic_radius": "Pelvic radius (per mm)", "degree_spondylolisthesis": "Grade of slip (spondylolisthesis, per %)"}
SRC = "Vertebral column data (Berthonnaud et al., 2005), UCI Machine Learning Repository"


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--js", default=os.path.join(ROOT, "js", "weights.js"))
    a = ap.parse_args(argv)
    print("PlastOrthoSentinel models")
    d2 = pd.read_csv(os.path.join(ROOT, "data", "vertebral_column_2C.csv"))
    d3 = pd.read_csv(os.path.join(ROOT, "data", "vertebral_column_3C.csv"))
    cols = list(LABELS)
    spine = fit_model("spine_abnormal", "Abnormal spine (disc hernia or slip)", d2[cols], (d2["class"] == "Abnormal").astype(int), LABELS,
                      outcome="Disc hernia or spondylolisthesis confirmed by the study's orthopaedic team", source=SRC,
                      note="One centre in France; age and sex not recorded, so fairness cannot be checked. Teaching demonstrator only.")
    ab = d3[d3["class"] != "Normal"]
    kind = fit_model("spine_type", "Spondylolisthesis rather than disc hernia", ab[cols], (ab["class"] == "Spondylolisthesis").astype(int), LABELS,
                     outcome="Spondylolisthesis (versus disc hernia), among abnormal spines", source=SRC, note=spine["note"])
    res = {"app": "PlastOrthoSentinel", "models": {"spine_abnormal": spine, "spine_type": kind}}
    write_js(a.js, "APP_WEIGHTS", res, "PlastOrthoSentinel model weights, checks and open-data cases")
    return res


if __name__ == "__main__":
    main()
