---
"@sdwa/components": patch
---

Stop iOS Safari zooming into form fields: `Input` and `TextArea` now use
16px text on touch screens (`pointer: coarse`) and keep 14px with a mouse or
trackpad. Field height is unchanged (38px). `AppLayout` uses `min-h-dvh`
instead of `min-h-screen`, so pages no longer scroll by the mobile toolbar
height.
