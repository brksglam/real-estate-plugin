# SmartPanel Icon Assets

This directory intentionally excludes binary icon files to keep the repository text-only. 

When packaging the Chrome extension for distribution, place 16px, 32px, 48px, and 128px PNG icons in this folder using the following names:

- `icon16.png`
- `icon32.png`
- `icon48.png`
- `icon128.png`

During development the extension generates a simple vector-based action icon at runtime, so these files are only required for publishing builds.
