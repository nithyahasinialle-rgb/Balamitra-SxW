# Facial recognition and child privacy report

## Decision

Balamitra does **not** recognise, match or identify faces.
- Children in activity photos are tagged by hand by the worker or teacher.
- Every saved photo carries `tagging: "MANUAL"` and `faceMatching: "NOT_ENABLED"`.
- The photo card says so: "Parent consent needed · tagged by hand · no face matching · stays on this phone".

**Why automatic face matching was not built.** It would first need all of the following, and none of them exist:
- a method validated on children of this age group;
- separate, explicit parental consent for biometric processing;
- a privacy impact assessment;
- a way to show and correct every match.

Without these, any match the app showed would be an unverified identification of a child.

The separate photo observation feature (`src/visual.js`) also names no condition, infers nothing from a face, and has no image model switched on.

## Activity photos (`src/media.js`, `public/finale-media.js`)

| Safeguard | How it works | Tested by |
|---|---|---|
| Consent before any photo | A child can be tagged only when a parent's or guardian's consent is on record: who gave it, how (verbal, signed or thumbprint), when, and who recorded it | `media: no photo without consent…` |
| Everyone visible is covered | The worker must confirm that every child who can be seen is tagged and has consent. Children without consent cannot be ticked | Same test; browser walkthrough |
| Withdrawal | Withdrawing consent deletes every photo the child is tagged in, group photos included, and the stored image itself | `media: withdrawing consent deletes…`; browser check that the image row was gone from storage |
| Role limits | The teacher sees and tags only the 3 to 6 year group. Photos that include other children are invisible to the teacher | `media: the teacher works only with the pre-school group` |
| No duplicates | The same photo cannot be saved twice | Test (HTTP 409) |
| Size | Photos are resized on the phone (at most 1280 px, under 900 KB). Anything larger, or anything that is not a JPEG/PNG/WebP image, is refused | Tests (HTTP 413 and 400) |
| Audit | Consent given or withdrawn, photo added, re-tagged or deleted: all are logged | Test; browser check of the audit log |
| Where data lives | In the Android app, in the phone's own SQLite database, one row per image. Nothing is uploaded | By design; this code path has no network calls |

## DPDP Act 2023: how the design lines up

This is a design note, not legal advice.

| Principle | In Balamitra |
|---|---|
| Verifiable parental consent for a child's data | Consent per child, with the person and method recorded |
| Notice | The consent screen tells the worker what to explain: the photos stay on this phone, are not shared, and consent can be withdrawn at any time |
| Purpose limitation | Photos are for classroom activity records only and are not analysed |
| Withdrawing is as easy as giving | One button, and deletion follows at once |
| Erasure | Withdrawal and deletion remove the image itself, not only the link to it |
| Data minimisation | Photos are resized; no face data, location or file metadata is kept |
| No tracking or profiling of children | No face matching and no automated decisions |

## Still needed for a real deployment

- A written consent form in the local language, and a decision on how long photos are kept.
- A device protection policy (screen lock, no shared phones), because the photos are on the phone.
- A privacy review before any future face matching, with its own separate consent.
- Activity photos were tested in a browser, with an image file standing in for the camera. Taking a photo with a real phone's camera has not been tested.
