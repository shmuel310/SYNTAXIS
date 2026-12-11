# SYNTAXIS Gold Evaluation Report (P4.2 / P7)

Evaluated **22 Hebrew** + **23 Greek** gold rows (45 total).

| lang | rule_id | tier | n | correct (primary) | correct (in options/alts) | precision | action |
|---|---|---|---|---|---|---|---|
| greek | `acc_direct_obj` | guess | 3 | 3 | 3 | 100.0% | keep (low evidence) |
| greek | `acc_obj_prep` | guess | 1 | 1 | 1 | 100.0% | keep (low evidence) |
| greek | `acc_with_inf_options` | options | 1 | 1 | 1 | 100.0% | keep (low evidence) |
| greek | `dat_bare_options` | options | 1 | 0 | 1 | 0.0% | keep (low evidence) |
| greek | `dat_obj_prep` | guess | 2 | 2 | 2 | 100.0% | keep (low evidence) |
| greek | `gen_obj_prep` | guess | 1 | 1 | 1 | 100.0% | keep (low evidence) |
| hebrew | `heb_dep_gen_construct` | options | 3 | 3 | 3 | 100.0% | keep (low evidence) |
| hebrew | `heb_nom_construct` | options | 2 | 0 | 0 | 0.0% | keep (low evidence) |
| hebrew | `heb_nom_obj` | guess | 2 | 2 | 2 | 100.0% | keep (low evidence) |
| hebrew | `heb_nom_subject` | guess | 3 | 3 | 3 | 100.0% | keep (low evidence) |
| hebrew | `heb_pred_verbless` | options | 2 | 2 | 2 | 100.0% | keep (low evidence) |
| hebrew | `heb_verb_inf_cs` | options | 2 | 2 | 2 | 100.0% | keep (low evidence) |
| hebrew | `heb_verb_qatal` | options | 1 | 1 | 1 | 100.0% | keep (low evidence) |
| hebrew | `heb_verb_volitional` | guess | 1 | 1 | 1 | 100.0% | keep (low evidence) |
| hebrew | `heb_verb_wayyiqtol` | options | 6 | 5 | 6 | 83.3% | single |
| greek | `macula_acc_direct` | derived | 1 | 1 | 1 | 100.0% | keep (low evidence) |
| greek | `macula_nom_predicate` | derived | 1 | 1 | 1 | 100.0% | keep (low evidence) |
| greek | `macula_nom_subject` | derived | 1 | 1 | 1 | 100.0% | keep (low evidence) |
| greek | `nom_clause_subject` | guess | 3 | 3 | 3 | 100.0% | keep (low evidence) |
| greek | `nom_equative_predicate` | guess | 1 | 1 | 1 | 100.0% | keep (low evidence) |
| greek | `nom_equative_subject` | guess | 1 | 1 | 1 | 100.0% | keep (low evidence) |
| greek | `pro_personal_rule` | guess | 2 | 0 | 0 | 0.0% | keep (low evidence) |
| greek | `ptc_articular_subst` | guess | 2 | 2 | 2 | 100.0% | keep (low evidence) |
| greek | `subj_hina_clause` | guess | 2 | 2 | 2 | 100.0% | keep (low evidence) |

**Overall primary precision:** 86.7% (39/45)

## Coverage Gaps (No Rule Fired)
- None in current gold set.
