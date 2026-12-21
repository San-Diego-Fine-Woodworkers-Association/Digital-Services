---
"@sdwa/components": minor
---

AppShell's header is three slots where the nav shows: mark and name on the left, nav centered on the page, actions on the right. Re-export `DialogTrigger`, `Heading`, `Text`, `RouterProvider` and `SortDescriptor` from react-aria-components, so apps don't install a second copy (whose contexts wouldn't reach these components). Calendar's month label no longer warns about a server/browser formatting mismatch.
