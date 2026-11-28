# Archived legacy sources

`applet/` is an old duplicate of the Android sources that was never a Gradle
module (`settings.gradle.kts` only includes `:app`). It was moved here from
`app/applet/` so nobody edits the dead copy by mistake while keeping the code
readable for reference (BUG-08 in `PROJECT_AUDIT/BUG_REPORT.md`).

Do not build or modify anything in this folder; the live sources are under
`app/src/main/`.
