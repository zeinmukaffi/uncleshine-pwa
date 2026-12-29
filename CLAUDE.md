# Uncle Shine PWA
Internal workshop ops app (React + Vite JSX, no TS, React Router, Oxlint, Firebase Auth & Firestore `asia-southeast2`, Cloudinary unsigned upload, `browser-image-compression`).

## Rules
- NEVER read/edit/print `.env.local`.
- NEVER add Firebase Storage or switch away from Cloudinary.
- Keep existing API/behavior intact in: `src/firebase/config.js` (`auth`,`db`), `src/services/authService.js`, `src/services/orderService.js`, `src/services/photoService.js`, `src/context/AuthContext.jsx`, `src/components/ProtectedRoute.jsx`.
- Add new services/helpers freely; run `npm run build` after each phase; do not break Oxlint.
- Mobile-first for `staff`; keep heavy pages & JSZip lazy-loaded via `React.lazy`.

## Roles & Routes
- `staff`: `/orders`, `/orders/new`, `/orders/:id`, `/orders/:id/capture` (no delete, no contentStatus/featured/ownerNote edits).
- `admin`: staff routes + `/gallery` (manage `contentStatus`).
- `owner`: read-only for order input/photo upload in UI; full access in rules + `/gallery` (`isFeatured`,`ownerNote`), `/dashboard`, `/settings`.
- Unauth -> `/login`. Redirect home via `getHomeRouteByRole(role)`.

## Firestore Schema
- `users/{uid}`: `{name, role:"staff"|"admin"|"owner", active:bool}`
- `orders/{US-YYYYMM-NOTA}`: `{notaNumber, brandModel, color, material, treatments[], notes, allowContent:bool, status:"waiting_before"|"in_progress"|"completed", contentStatus:"unreviewed"|"ready_to_post"|"posted", isFeatured:bool, ownerNote:string, createdBy, createdByName, createdAt, updatedAt, photos:{before:{samping?,atas?,sol?}, progress:{detail?}, after:{samping?,atas?,sol?}}}`
  - Photo obj: `{url, path, sizeKB, contentType, takenBy, takenByName, takenAt}`
  - Existing composite index: `orders(status ASC, createdAt DESC)`.
- `services/{id}` (new): `{name, active:bool, sortOrder:number}`; fallback to `TREATMENT_OPTIONS` if empty.

## Existing Exports
- `authService`: `loginUser`, `logoutUser`, `getUserProfile`, `getHomeRouteByRole`
- `orderService`: `TREATMENT_OPTIONS`, `ORDER_STATUS_LABELS`, `createOrder`, `getOrdersByStatus`, `searchOrdersByNota`, `getOrderById`
- `photoService`: `PHOTO_SLOTS`, `STAGE_LABELS`, `isValidStageSlot`, `compressShoePhoto`, `uploadOrderPhoto`
- `AuthContext`: `AuthProvider`, `useAuth` -> `{user,profile,role,loading,authError,clearAuthError}`

## UI Tokens
Light theme (`bg-white`/`bg-slate-50` for accurate shoe colors), dark green accent, soft yellow warning badges. `CapturePage`: NO `backdrop-blur`/heavy filters on `<video>`; keep `opacity-30` ghost overlay & 4:5 crop.