# NestHub Device Variants & Aspect-Ratio Matrix

Every major UI or layout update in `apps/web/`, `apps/android/`, and `apps/desktop/` must be checked against these three primary device variants.

| Variant | Device / Target | Resolution & Aspect Ratio | Client | Notes |
|---|---|---|---|---|
| **Portal 2** | Meta Portal 2 (`omni_prod`, `821LCM04Z110Q823`) | `1280×800` landscape (**16:10**), `160` dpi (physical `800×1280`) | `apps/android/` (`com.nesthub.client`) | **Measured:** Android 10 (API 29), `arm64-v8a`, ~2.8 GB RAM (`~882 MB` avail), WebView `com.facebook.portal.webview` (`16.0.1.0.0.1038095491`, `targetSdkVersion 35`). Coexists with Immortal Launcher & PortalHub. |
| **Galaxy Tab S10+** | Samsung Galaxy Tab S10+ (`SM_X826B`, `R52XA008D0N`) | `2800×1752` landscape (**16:10**) / portrait | `apps/android/` (`com.nesthub.client`) or Chrome PWA | Hardware-accelerated WebView, `sensorLandscape`, immersive fullscreen, `FLAG_KEEP_SCREEN_ON`, `>=48px` touch targets. |
| **Desktop / Wall Display** | Surface Laptop 3, Linux (Fedora/Ubuntu), Windows, macOS | `1920×1080` (**16:9**) / `2256×1504` (**3:2**) landscape | `apps/desktop/` (Tauri v2) or Web/PWA | Responsive from widescreen wall display down to tablet/portrait. |

## Layout Checklist for Every Major Update
1. **Portal 2 (`1280×800`, 16:10):** Clock, weather, filter chips, and primary widgets fit without clipping or horizontal scroll; moderate blur/animations for ~2.8 GB RAM.
2. **Galaxy Tab S10+ (16:10 tablet):** All interactive targets `>=48px`, smooth transitions, clean landscape split-pane and portrait stacking.
3. **Desktop / 16:9 Wall Display:** Across-the-room legibility, full-bleed photo scrim contrast, clean 3-preset layouts (`Ambient Photo + Agenda`, `Family Command Grid`, `Full-Screen Calendar`).
