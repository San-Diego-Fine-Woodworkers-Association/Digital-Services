---
"@sdwa/components": minor
---

Field text is 16px on every device: `Input`, `TextArea`, and `Select`'s
trigger and options (previously 14px). This stops iOS Safari zooming into a
focused field and reads better; line heights are unchanged, so fields stay
38px tall (Select options 44px). Labels, descriptions, checkboxes and
buttons stay 14px. `AppLayout` uses `min-h-dvh` instead of `min-h-screen`,
so pages no longer scroll by the mobile toolbar height.
