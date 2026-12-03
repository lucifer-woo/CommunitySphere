# CommunitySphere — Full Codebase Documentation

Comprehensive module-by-module documentation of **CommunitySphere**, detailing every file, its use cases, exported symbols, and core implementation logic.

---

## 1. Project Overview & Tech Stack

**CommunitySphere** is a neighborhood/community web application supporting unified local news, official notices, short community tweets with trending topics, peer-to-peer item lending & lost-and-found (`LendMart`), a local service directory with ratings/reviews, real-time notifications, and password-protected private community spaces (`Channels`).

* **Frontend Framework:** React `19.2.6` + Vite `8.0.12` (`react-router-dom` `7.15.1`)
* **Backend-as-a-Service:** Firebase `12.13.0` (Authentication & Cloud Firestore; Storage SDK initialized)
* **Media Handling:** Cloudinary (`@cloudinary/react`, `@cloudinary/url-gen`, plus unsigned REST uploads with Base64 Data URL fallback)
* **Icons & Styling:** `lucide-react` + modular CSS with dark glassmorphism design tokens in `src/index.css`
* **Security Tooling:** Pre-commit / pre-push / pre-build secret scanner (`scripts/check-secrets.js`) and Git hook installer (`scripts/install-hooks.js`)

---

## 2. High-Level Architecture & Routing

```mermaid
flowchart TD
    Main["src/main.jsx"] --> App["src/App.jsx"]
    App --> Auth["AuthProvider (src/contexts/AuthContext.jsx)"]
    Auth --> Chan["ChannelProvider (src/contexts/ChannelContext.jsx)"]
    Chan --> Layout["Layout (src/components/Layout.jsx)"]

    Layout -- "Not logged in" --> AuthPage["AuthPage (src/pages/AuthPage.jsx)"]
    Layout -- "/" --> NewsFeed["NewsFeed (src/pages/NewsFeed.jsx)"]
    Layout -- "/channels" --> ChannelsPage["ChannelsPage (src/pages/ChannelsPage.jsx)"]
    Layout -- "/channels/:channelId" --> ChannelSpace["ChannelPrivateSpace (src/pages/ChannelPrivateSpace.jsx)"]
    Layout -- "/notices" --> NoticeBoard["NoticeBoard (src/pages/NoticeBoard.jsx)"]
    Layout -- "/tweets" --> LocalTweets["LocalTweets (src/pages/LocalTweets.jsx)"]
    Layout -- "/lendmart" --> LendMart["LendMart (src/pages/LendMart.jsx)"]
    Layout -- "/directory" --> SupporterDir["SupporterDirectory (src/pages/SupporterDirectory.jsx)"]
    Layout -- "/profile" --> ProfilePage["ProfilePage (src/pages/ProfilePage.jsx)"]

    ChannelSpace --> NewsFeed
    ChannelSpace --> NoticeBoard
    ChannelSpace --> LocalTweets
    ChannelSpace --> LendMart
    ChannelSpace --> SupporterDir
```

**Scoping Pattern (`channelId`):**
All five community content pages (`NewsFeed`, `NoticeBoard`, `LocalTweets`, `LendMart`, `SupporterDirectory`) accept an optional `channelId = null` prop:
* When `channelId` is `null` (top-level routes), they display only **public/main community** documents (`!item.channelId`).
* When rendered inside `ChannelPrivateSpace`, they receive `channelId={channel.id}` and filter documents to `item.channelId === channelId`, tagging newly created records with that `channelId`.

---

## 3. Entry Points & App Shell

### `index.html`
* **Use Cases:** HTML shell for the Vite SPA, security meta tags, typography, and mount root.
* **Main Logic:**
  * Sets `referrer` (`strict-origin-when-cross-origin`) and `X-Content-Type-Options` (`nosniff`) meta headers.
  * Preconnects and loads Google Fonts (`Outfit` and `Plus Jakarta Sans`).
  * Mounts React onto `<div id="root"></div>` via `/src/main.jsx`.

### `src/main.jsx`
* **Use Cases:** Application bootstrap entry point.
* **Main Logic:** Imports global styles (`./index.css`) and renders `<App />` inside React `<StrictMode>` attached to `#root`.

### `src/App.jsx`
* **Use Cases:** Central router configuration and global context provider composition.
* **Main Logic:**
  * Wraps the app in `<Router>` (`BrowserRouter`), `<AuthProvider>`, and `<ChannelProvider>`.
  * Defines `AppRoutes` nested under `<Route path="/" element={<Layout />}>`:
    * `index` → `<NewsFeed />`
    * `channels` → `<ChannelsPage />`
    * `channels/:channelId` → `<ChannelPrivateSpace />`
    * `notices` → `<NoticeBoard />`
    * `tweets` → `<LocalTweets />`
    * `lendmart` → `<LendMart />`
    * `directory` → `<SupporterDirectory />`
    * `profile` → `<ProfilePage />`

---

## 4. Configuration, Rules & Security Scripts

### `src/firebase.js`
* **Use Cases:** Initializes Firebase SDK services once from Vite environment variables without hardcoding keys in source code.
* **Main Logic:**
  * Builds `firebaseConfig` from `import.meta.env.VITE_FIREBASE_*` (`API_KEY`, `AUTH_DOMAIN`, optional `DATABASE_URL`, `PROJECT_ID`, `STORAGE_BUCKET`, `MESSAGING_SENDER_ID`, `APP_ID`).
  * Warns in development mode (`import.meta.env.DEV`) if `firebaseConfig.apiKey` is missing.
  * Initializes `app = initializeApp(firebaseConfig)` and exports `auth` (`getAuth`), `db` (`getFirestore`), `storage` (`getStorage`), and default `app`.

### `src/utils/cloudinary.js`
* **Use Cases:** Client-side Cloudinary image transformation URL generation, public ID extraction, and resilient image upload with local Data URL fallback.
* **Main Logic & Exports:**
  * `CLOUD_NAME` / `cld`: Initializes `Cloudinary` (`@cloudinary/url-gen`) using `import.meta.env.VITE_CLOUDINARY_CLOUD_NAME`.
  * `getCloudinaryImage(publicId, width = 500, height = 500)`: Returns a `cld.image(publicId)` instance configured with `.format('auto')`, `.quality('auto')`, and `.resize(auto().gravity(autoGravity()).width(width).height(height))`.
  * `extractPublicId(url)`: Parses `res.cloudinary.com/.../upload/(v123/)?<publicId>.<ext>` URLs to recover the `public_id`.
  * `fileToDataString(file)`: Uses `FileReader.readAsDataURL` inside a `Promise` to convert a `File` to a base64 Data URL.
  * `uploadImageToCloudinary(file, preset = 'ml_default')`:
    1. Posts `FormData` (`file`, `upload_preset`) to `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`.
    2. On failure when `preset === 'ml_default'`, retries once with `preset = 'unsigned'`.
    3. If both upload attempts fail (or network errors occur), falls back to `fileToDataString(file)` returning `{ publicId: null, url: dataString }` so posts still retain images.

### `vite.config.js`
* **Use Cases:** Vite bundler configuration, production hardening, and bundle chunking.
* **Main Logic:**
  * Disables `build.sourcemap` (`false`) so source code and env references aren't exposed in production DevTools.
  * Splits `node_modules/firebase` into a dedicated `firebase` chunk (`chunkSizeWarningLimit: 1200`).
  * Drops `console` and `debugger` statements via `oxc.drop` when `mode === 'production'`.

### `eslint.config.js`
* **Use Cases:** JavaScript/JSX linting rules for browser code and React Hooks/Fast Refresh.
* **Main Logic:** Ignores `dist`, applies `@eslint/js` recommended rules, `eslint-plugin-react-hooks` flat recommended config, and `eslint-plugin-react-refresh` Vite rules across `**/*.{js,jsx}` with `globals.browser`.

### `package.json`
* **Use Cases:** Dependency manifest and npm lifecycle scripts.
* **Scripts:**
  * `dev`: Starts `vite` dev server.
  * `prebuild`: Automatically runs `node scripts/check-secrets.js` before `build`.
  * `build`: Runs `vite build`.
  * `check:secrets`: Runs `node scripts/check-secrets.js`.
  * `prepare`: Runs `node scripts/install-hooks.js` on `npm install`.
  * `lint`: Runs `eslint .`.
  * `preview`: Runs `vite preview`.

### `firebase.json`, `firestore.rules`, `storage.rules`
* **Use Cases:** Firebase deployment mapping and server-side security enforcement.
* **Main Logic:**
  * `firebase.json` maps Firestore rules to `firestore.rules` and Storage rules to `storage.rules`.
  * `firestore.rules`: Defines `isAuthenticated()` and `isOwner(userId)` helpers. Enforces:
    * `users/{userId}`: Authenticated read; owner-only create/update; delete forbidden.
    * `lendmart/{itemId}`: Authenticated read; create requires `authorId == request.auth.uid`; update/delete requires existing `resource.data.authorId == request.auth.uid`.
    * `channels/{channelId}` (and nested `messages/{messageId}`): Authenticated read; create requires `creatorId` / `authorId == request.auth.uid`; update/delete restricted to creator/author.
    * *(Note: `news`, `notices`, `tweets`, `directory`, and `notifications` collections used in the UI are not yet listed in `firestore.rules` and should be added before deploying strict production rules.)*
  * `storage.rules`: Allows authenticated read on `{allPaths=**}` and authenticated writes only for `image/*` files under 10 MB.

### `.env.example` & `.gitignore`
* **Use Cases:** Template for required environment variables and exclusion of sensitive/build files from Git.
* **Main Logic:** `.env.example` documents `VITE_FIREBASE_*` and `VITE_CLOUDINARY_CLOUD_NAME`. `.gitignore` excludes `node_modules`, `dist`, `.env`, `.env.*` (except `!.env.example`), key/cert extensions (`*.key`, `*.pem`, `*.p12`, `*.pfx`, `*.pkcs12`, `*.jks`), credential JSONs (`*serviceAccount*.json`, `*adminsdk*.json`, `*credentials*.json`), `.secret*`, and `.firebase/` / debug logs.

### `scripts/check-secrets.js`
* **Use Cases:** Prevents accidental staging, committing, building, or pushing of `.env` files, private keys, credentials, or API secrets to GitHub.
* **Main Logic:**
  1. Inspects `git ls-files -z` to ensure no forbidden files (`.env`, keys, credential JSONs, `dist/`) are tracked.
  2. Inspects `git diff --cached --name-only -z` and scans staged file contents (`git show :file`) for forbidden filenames and secret regexes (`PRIVATE KEY`, `AIza...`, `cloudinary://...`, `api_secret`, GitHub tokens, AWS keys, `sk-` / `_live_` keys, and `service_account` credential JSONs).
  3. When invoked with `--pre-push`, inspects unpushed commit diffs (`git log -p @{u}..HEAD` or `HEAD`).
  4. Scans working tree source files (excluding `node_modules`, `.git`, `dist`, `.env*`, binaries, and itself). Exits with code `1` on any match.

### `scripts/install-hooks.js`
* **Use Cases:** Automates local Git hook setup for secret scanning.
* **Main Logic:** Checks for `.git/`, creates `.git/hooks/` if missing, and writes executable `pre-commit` (`node scripts/check-secrets.js`) and `pre-push` (`node scripts/check-secrets.js --pre-push`) hook scripts.

---

## 5. Context Modules (Global State)

### `src/contexts/AuthContext.jsx`
* **Use Cases:** Manages user authentication session, Firestore user profile state, and account operations across the entire app.
* **Main Logic & Exports (`useAuth()`, `AuthProvider`):**
  * Subscribes to Firebase `onAuthStateChanged(auth, ...)`. When signed in, fetches `users/{uid}` from Firestore into `userProfile`; blocks rendering children until initial `loading` resolves.
  * `signup(email, password, name, phone)`: Calls `createUserWithEmailAndPassword` and creates `users/{uid}` document with `{ name, email, phone, createdAt }`.
  * `login(email, password)`: Calls `signInWithEmailAndPassword`.
  * `logout()`: Calls `signOut(auth)`.
  * `resetPassword(email)`: Calls `sendPasswordResetEmail`.
  * `updateUserPassword(password)`: Calls `updatePassword(currentUser, password)`.
  * `updateProfile(name, phone)`: Updates `users/{uid}` in Firestore and syncs local `userProfile` state.

### `src/contexts/ChannelContext.jsx`
* **Use Cases:** Manages the real-time list of private channels, active channel selection, and persisted unlock state in `localStorage`.
* **Main Logic & Exports (`useChannels()`, `ChannelProvider`):**
  * Persists `unlockedChannelIds` in `localStorage` under `'unlocked_channels'`.
  * Subscribes to `subscribeChannels` on mount, updating `channels`, `loading`, and `fetchError`.
  * `createChannel({ name, description, password, photoFile })`: Validates login, delegates to `channelService.createChannel`, auto-unlocks the new channel ID, and sets `activeChannel`.
  * `unlockChannel(channelId, passwordInput)`: Finds channel, verifies password via `verifyChannelPassword`, adds ID to `unlockedChannelIds`, and sets `activeChannel`.
  * `isChannelUnlocked(channelId)`: Returns `true` automatically if `currentUser.uid === target.creatorId` or if `channelId` is in `unlockedChannelIds`.
  * `selectChannel(channelId)` / `leaveActiveChannel()`: Updates or clears `activeChannel`.

---

## 6. Service Modules

### `src/services/channelService.js`
* **Use Cases:** Encapsulates Firestore `channels` operations, channel avatar uploads, and password hashing/verification.
* **Main Logic & Exports:**
  * `hashPassword(rawPassword)`: Hashes trimmed password using Web Crypto `crypto.subtle.digest('SHA-256', ...)` and returns lowercase hex string.
  * `createChannel({ name, description, password, photoFile, currentUser, userProfile })`: Validates inputs, optionally uploads `photoFile` via `uploadImageToCloudinary`, hashes password, and writes a new document to `channels` (`name`, `description`, `password`, `imageUrl`, `publicId`, `creatorId`, `creatorName`, `createdAt`, `membersCount`, `unlockedUsers`).
  * `subscribeChannels(onData, onError)`: Real-time `onSnapshot` listener on `channels` ordered by `createdAt` descending.
  * `verifyChannelPassword(channel, inputPassword)`: Compares trimmed input directly (for legacy plaintext channels) or against its SHA-256 hash.

### `src/services/lendmartService.js`
* **Use Cases:** Encapsulates Firestore CRUD and real-time subscriptions for the `lendmart` collection.
* **Main Logic & Exports:**
  * `postLendMartItem(...)`: Uploads optional image via `uploadImageToCloudinary`, backfills `users/{uid}.phone` if missing in `userProfile`, and creates a `lendmart` document with `status: 'available'` and optional `channelId`.
  * `subscribeLendMartItems(onData, onError, channelId = null)`: Listens to `lendmart` ordered by `createdAt` descending and filters client-side by `channelId` (matching `channelId` when inside a channel, or `!item.channelId` for the main feed).
  * `deleteLendMartItem(id)`: Deletes document from `lendmart`.
  * `updateLendMartDescription(id, description)`: Updates `description` field.
  * `toggleLendMartStatus(id, currentStatus)`: Toggles `status` between `'available'` and `'unavailable'`.

---

## 7. Reusable UI Components

### `src/components/Layout.jsx`
* **Use Cases:** Top navigation bar, authentication gate, global notifications popover, and nested route `<Outlet />` container.
* **Main Logic:**
  * Auth Gate: If `!currentUser`, renders `<AuthPage />` instead of the main app shell.
  * Real-Time Notifications: Queries `notifications` (`orderBy('createdAt', 'desc')`, `limit(50)`) and filters for `n.target === 'all' || n.target === currentUser.uid`.
  * Computes `unreadCount` by checking `!n.readBy?.includes(currentUser.uid)`.
  * `handleNotificationClick(notif)`: Appends `currentUser.uid` to `notif.readBy` in Firestore and navigates to `notif.link`.
  * `handleMarkAllAsRead()`: Uses Firestore `writeBatch` to mark all unread notifications as read atomically.
  * Closes notifications dropdown on outside clicks via `document.addEventListener('click', ...)`.
  * Renders navigation links to `/channels`, `/`, `/notices`, `/tweets`, `/lendmart`, `/directory`, `/profile`, plus greeting and logout button.

### `src/components/Logo.jsx`
* **Use Cases:** Brand SVG mark used in the navbar, auth screen, and channel creation modal.
* **Main Logic:** Renders a scalable SVG hexagon-and-node emblem with CSS/SVG linear gradients (`#6366f1`, `#a855f7`, `#ec4899`, `#3b82f6`).

### `src/components/CloudinaryImage.jsx`
* **Use Cases:** Unified media renderer that prefers optimized Cloudinary transforms and falls back to plain URLs or Base64 Data URLs.
* **Main Logic:**
  * Resolves `effectivePublicId = publicId || extractPublicId(imageUrl)`.
  * If `effectivePublicId` exists, constructs a `cldImg` via `getCloudinaryImage` and renders `<AdvancedImage>`.
  * Otherwise renders `<img src={imageUrl} />`, or `fallbackPlaceholder` if no media exists.

### `src/components/ImagePreviewModal.jsx`
* **Use Cases:** Fullscreen lightbox modal to inspect and download attached photos on notices and tweets.
* **Main Logic:**
  * Closes on `Escape` key press or backdrop click.
  * Resolves `targetUrl` from `imageUrl` or Cloudinary URL from `effectivePublicId`.
  * `handleDownload`: Fetches the image as a `Blob`, creates an object URL, triggers a programmatic `<a download>` click, and revokes the URL (falling back to `window.open` if CORS/fetch fails).

---

## 8. Page Modules (Features & Main Logic)

### `src/pages/AuthPage.jsx`
* **Use Cases:** Sign-in, sign-up (with name and optional phone), and password reset flow.
* **Main Logic:**
  * Toggles between Login and Sign Up mode (`isLogin`).
  * Calls `login()` or `signup()` from `useAuth()`, navigates to `/` on success, and maps Firebase auth error codes (`auth/invalid-credential`, `auth/wrong-password`, `auth/user-not-found`, `auth/email-already-in-use`) to user-friendly messages.
  * `handleResetPassword`: Sends a password reset email via `resetPassword(email)` after verifying an email is entered.

### `src/pages/ProfilePage.jsx`
* **Use Cases:** Allows authenticated users to update their display name, contact phone (used for LendMart), and account password.
* **Main Logic:**
  * Initializes `name` and `phone` from `userProfile`.
  * `handleUpdateProfile`: Calls `updateProfile(name, phone)` from `useAuth()` and displays success/error feedback.
  * `handleUpdatePassword`: Calls `updateUserPassword(password)` (min length 6) and clears the input on success.

### `src/pages/NewsFeed.jsx`
* **Use Cases:** Unified community timeline aggregating `news`, `notices`, and `tweets` (either main community or scoped to a `channelId`), with search, category filtering, posting, voting, and 2-level nested comments/replies.
* **Main Logic:**
  * Subscribes to three real-time Firestore queries (`news`, `notices`, `tweets`) filtered by `channelId`, merges them, and sorts descending by `createdAt`.
  * Filters `combinedFeed` by `selectedCategory` (`all`, `news`, `notices`, `tweets`) and `searchQuery` (matching `content`, `authorName`, or `title`).
  * `handlePost`: Uploads optional image via `uploadImageToCloudinary`, adds document to `news`, and pushes a broadcast document (`target: 'all'`) to `notifications`.
  * `handleVote`: Mutually exclusive upvote/downvote arrays (`upvotes`, `downvotes`) stored directly on `news` or `tweets` documents.
  * Nested Comments & Replies: Stores `comments` array with embedded `replies` array on each post document; supports create, inline edit, and delete (owner-checked in UI) and sends targeted `notifications` (`target: postAuthorId` or `commentAuthorId`) when someone else comments/replies.

### `src/pages/NoticeBoard.jsx`
* **Use Cases:** Dedicated board for official announcements (`notices`) with optional image attachments, fullscreen preview/download, and owner deletion.
* **Main Logic:**
  * Subscribes to `notices` ordered by `createdAt` desc, filtered by `channelId`.
  * `handlePostNotice`: Uploads optional image via `uploadImageToCloudinary`, inserts into `notices`, and broadcasts a `type: 'notice'` notification to `notifications`.
  * `handleDeleteNotice`: Confirms and deletes the document from `notices`.
  * Clicking a notice image opens `<ImagePreviewModal />`.

### `src/pages/LocalTweets.jsx`
* **Use Cases:** X/Twitter-style microblogging feed (600-character limit) with image attachments, search, voting, nested comments/replies, live member sidebar, and dynamic trending hashtags/top posts.
* **Main Logic:**
  * Subscribes to `tweets` (filtered by `channelId`) and `users` (`limit(15)` for the "People in Forum" sidebar, falling back to unique authors derived from loaded tweets if `users` is empty).
  * `getTrendingItems()`:
    * Extracts `#hashtags` via regex `/#[a-zA-Z0-9_]+/g` and ranks them by `upvotes * 2 + comments * 3 + 1`.
    * Ranks `topPosts` (top 4) by `upvotes * 3 + comments * 2`.
    * Clicking a trend filters the feed via `setSearchQuery`.
  * `handleTweet`: Validates 600-char limit, uploads optional image, saves to `tweets`, and creates a broadcast `notifications` record.
  * Supports voting (`handleVote`), comments (`handleComment`, `handleEditComment`, `handleDeleteComment`), single-level replies (`handleReply`), clipboard link sharing, and `<ImagePreviewModal />`.

### `src/pages/LendMart.jsx`
* **Use Cases:** Community item lending and lost-and-found marketplace (`lending` vs `lostfound` tabs) with availability toggles, inline description editing, and one-tap Call / Copy Phone / Email actions.
* **Main Logic:**
  * Delegates all Firestore operations to `lendmartService.js` (`subscribeLendMartItems`, `postLendMartItem`, `deleteLendMartItem`, `updateLendMartDescription`, `toggleLendMartStatus`).
  * Pre-fills `contactPhone` from `userProfile.phone` and enforces a phone number before posting.
  * Allows item owners (`item.authorId === currentUser.uid`) to toggle `available`/`unavailable`, edit descriptions inline, or delete listings.

### `src/pages/SupporterDirectory.jsx`
* **Use Cases:** Searchable neighborhood service provider directory (Plumber, Electrician, Auto/Cab, Doctor/Clinic, Security Guard, Salon/Barber, Water Supplier, plus custom categories) with custom key-value attributes, call/copy actions, and a community reviews/ratings modal.
* **Main Logic:**
  * Subscribes to `directory` filtered by `channelId`.
  * Builds `dynamicCategories` by combining built-in `CATEGORIES` with any custom categories present on stored service documents.
  * Supports adding arbitrary `customFields` (`{ label, value }`) when creating a service entry.
  * Reviews Modal (`activeService`):
    * Subscribes to subcollection `directory/{serviceId}/reviews` ordered by `createdAt` desc.
    * `handleSubmitReview`: Adds a new review document (`reviewerName`, `rating`, `text`, `isGood`, `isAvailable`, `customFeedback`), fetches all reviews in the subcollection via `getDocs` to recompute average `rating` and `ratingCount`, and updates the parent `directory/{serviceId}` document.

### `src/pages/ChannelsPage.jsx`
* **Use Cases:** Directory of password-protected private communities (`channels`), allowing users to search, create new channels with an avatar and password, or unlock existing channels.
* **Main Logic:**
  * Reads `channels`, `createChannel`, `unlockChannel`, `isChannelUnlocked`, `selectChannel` from `useChannels()`.
  * Create Modal: Uses `URL.createObjectURL` for live avatar preview (revoked on cleanup), then submits to `createChannel` and navigates to `/channels/${newChan.id}`.
  * Clicking an unlocked channel navigates directly to `/channels/${channel.id}`; clicking a locked channel opens the password verification modal (`handleVerifyPassword` → `unlockChannel`).

### `src/pages/ChannelPrivateSpace.jsx`
* **Use Cases:** Isolated workspace for an unlocked private community, embedding all five community modules scoped to that channel.
* **Main Logic:**
  * Reads `:channelId` via `useParams()`.
  * Guards access: Shows a "Channel Not Found" card if the channel doesn't exist, or a "Private Community Locked" card redirecting back to `/channels` if `!isChannelUnlocked(channelId)`.
  * Renders channel header (avatar via `CloudinaryImage`, name, description) and tab switcher (`news`, `notices`, `tweets`, `lendmart`, `directory`), passing `channelId={channel.id}` to whichever page tab is active.

---

## 9. Firestore Collections Summary

| Collection / Path | Written By | Read By | Key Fields |
| :--- | :--- | :--- | :--- |
| `users/{uid}` | `AuthContext`, `lendmartService` | `AuthContext`, `LocalTweets` | `name`, `email`, `phone`, `createdAt` |
| `news/{id}` | `NewsFeed` | `NewsFeed` | `content`, `photoUrl`, `publicId`, `channelId`, `authorId`, `authorName`, `upvotes`, `downvotes`, `comments`, `createdAt` |
| `notices/{id}` | `NoticeBoard` | `NoticeBoard`, `NewsFeed` | `title`, `content`, `photoUrl`, `publicId`, `channelId`, `authorId`, `authorName`, `createdAt` |
| `tweets/{id}` | `LocalTweets`, `NewsFeed` | `LocalTweets`, `NewsFeed` | `content`, `photoUrl`, `publicId`, `channelId`, `authorId`, `authorName`, `authorEmail`, `upvotes`, `downvotes`, `comments`, `createdAt` |
| `lendmart/{id}` | `lendmartService` | `LendMart` | `type`, `title`, `description`, `imageUrl`, `publicId`, `channelId`, `authorId`, `authorName`, `authorPhone`, `authorEmail`, `status`, `createdAt` |
| `directory/{id}` | `SupporterDirectory` | `SupporterDirectory` | `name`, `category`, `phone`, `rating`, `ratingCount`, `availability`, `customFields`, `channelId`, `createdAt` |
| `directory/{id}/reviews/{rid}` | `SupporterDirectory` | `SupporterDirectory` | `reviewerName`, `rating`, `text`, `isGood`, `isAvailable`, `customFeedback`, `createdAt` |
| `channels/{id}` | `channelService` | `channelService` (`ChannelContext`) | `name`, `description`, `password` (SHA-256 hex), `imageUrl`, `publicId`, `creatorId`, `creatorName`, `membersCount`, `unlockedUsers`, `createdAt` |
| `notifications/{id}` | `NewsFeed`, `NoticeBoard`, `LocalTweets`, `Layout` | `Layout` | `type`, `title`, `message`, `senderId`, `senderName`, `target` (`'all'` or `uid`), `readBy`, `link`, `createdAt` |

---

## 10. Styling System

* **Global Theme (`src/index.css` & `src/App.css`):** Defines CSS custom properties in `:root` (dark theme palette `#0b0f19` / `#1e293b`, indigo/purple/pink gradients, glass panel backgrounds/borders, inputs, scrollbars, and keyframe animations like `fadeIn`, `slideUp`, `scaleIn`, `slideDown`, `pulseGlow`, `floatAnim`).
* **Module Stylesheets:** Every major component/page pairs with a scoped CSS file using class prefixes (`ly-` for `Layout`, `at-` for `AuthPage`, `pf-` for `ProfilePage`, `nf-` for `NewsFeed`, `nt-` for `NoticeBoard`, `lt-x-` for `LocalTweets`, `lm-` for `LendMart`, `dir-` for `SupporterDirectory`, `ch-` for `ChannelsPage`, `cps-` for `ChannelPrivateSpace`, `ipm-` for `ImagePreviewModal`).
