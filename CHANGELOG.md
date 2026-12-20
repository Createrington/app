## v1.88.0 (2026-12-20)

### @createrington/server (1.87.0 → 1.88.0)
- [add] Add team treasuries: a shared account per party that members fund from their balance, bills or conveyors, with a ledger, officer spending and disbanding, served to the mods under `/api/treasury` (mod API 2.3.0)
- [add] Add admin endpoints that list a server's treasury accounts and every request the game server sent to one, with its answer and ledger rows
- [change] Count money held in team treasuries in the admin economy overview's total in circulation, which now also reports the treasury part on its own
- [security] Refuse request paths with dot segments, doubled or encoded slashes or backslashes, so a proxy path allowlist cannot be bypassed
- [chore] Replace `copyfiles` with a built-in asset copy script in the build and bump `semver`, clearing the `pnpm audit` findings

### @createrington/client (0.2.112 → 0.2.113)
- [add] Show party treasuries on the admin parties page, with each account's balance and status and a filterable ledger of the requests it received
- [chore] Bump vite to 7.3.8, which fixes a critical dev server remote code execution finding from `pnpm audit`

### @createrington/shared (1.19.4 → 1.20.0)
- [add] Add the treasury status, operation, transaction and source types, and the `treasury_contribution` balance transaction type

## v1.87.2 (2026-12-14)

### @createrington/client (0.2.111 → 0.2.112)
- [fix] Fix tall dialogs running off small screens, so their title and buttons stay visible while the content in between scrolls

## v1.87.1 (2026-12-12)

### @createrington/client (0.2.110 → 0.2.111)
- [add] Add a GitHub link to the Createrington organization in the site footer, next to the Discord and CurseForge links

## v1.87.0 (2026-12-11)

### @createrington/server (1.86.1 → 1.87.0)
- [add] Add `POST /api/internal/member-lookup`, which tells skin-api whether a Discord account belongs to a Createrington player, mounted only when `INTERNAL_API_SHARED_SECRET` is set
- [fix] Fix outsiders being able to block Skin API sign-ins through Createrington by using up the rate limit shared with skin-api's internal calls

## v1.86.1 (2026-12-11)

### @createrington/server (1.86.0 → 1.86.1)
- [refactor] Paint the leaderboard og card, Discord welcome cards and pose thumbnails through the shared `@createrington/brand-canvas` package, no behavior change
- [chore] Move the `util:render-*` og card, README banner, social preview and installer asset scripts out of the server into `@createrington/tools`

### @createrington/client (0.2.109 → 0.2.110)
- [fix] Fix the "Get an API key" button on the skin API promo opening the retired invite request page instead of the skin API's register page

### @createrington/tools (new: 1.0.0)
- [add] Add a `tools` workspace for the og card, README banner, social preview and launcher installer asset renderers, run as `pnpm --filter @createrington/tools render:<name>`

## v1.86.0 (2026-12-11)

### @createrington/server (1.85.2 → 1.86.0)
- [add] Add `GET /api/servers/status/badge`, a shields.io endpoint badge that shows the server as online, maintenance or offline (red when down), with an optional `server` slug filter

## v1.85.2 (2026-12-10)

### @createrington/server (1.85.1 → 1.85.2)
- [chore] Add `util:render-readme-banner` and `util:render-social-preview` scripts that render the README team banner and the repository social preview image

### @createrington/client (0.2.108 → 0.2.109)
- [chore] Remove low-value client unit tests, no behavior change

### Root
- [chore] Add a team banner to the README and a social preview image for the repository
- [chore] Ignore two more `tar` advisories in `pnpm audit` that only reach the Infisical CLI installer

## v1.85.1 (2026-12-06)

### @createrington/server (1.85.0 → 1.85.1)
- [fix] Fix private bot replies to slash commands showing up in the website's server chat
- [fix] Fix `/pay` naming the recipient by their Discord tag instead of their Minecraft username in the transfer confirmation

## v1.85.0 (2026-12-05)

### @createrington/server (1.84.3 → 1.85.0)
- [change] Show app release announcements in Discord as counts of features, fixes and other changes instead of one count per change type

### @createrington/client (0.2.107 → 0.2.108)
- [fix] Fix pages reloading their data and losing typed text right after they load for signed-in admins

## v1.84.3 (2026-12-05)

### @createrington/server (1.84.2 → 1.84.3)
- [chore] Bump `@createrington/content-gateway-client` from 0.2.0 to 0.5.0

### @createrington/client (0.2.106 → 0.2.107)
- [refactor] Rename every client source file to kebab-case, so open branches importing the old PascalCase or camelCase paths need their imports updated

## v1.84.2 (2026-12-05)

### @createrington/server (1.84.1 → 1.84.2)
- [fix] Fix the launcher signing players out when a token refresh is retried or two refreshes run at once
- [fix] Fix the role panel refusing ordinary roles; it now refuses only roles that grant moderation permissions
- [fix] Fix registration channels of verified members being closed on every restart instead of 24 hours after registration
- [fix] Fix messages sent from the website showing under the bot's name in the website's server chat instead of the player's
- [security] Refuse preset roles in the role panel that grant moderation permissions in any channel
- [chore] Ignore three `tar` advisories in `pnpm audit` that only reach the Infisical CLI installer

### @createrington/client (0.2.105 → 0.2.106)
- [fix] Fix live data loading forever when websockets are blocked; the site falls back to polling and shows "Status unavailable" when data never arrives
- [fix] Fix the home page, online players page and server chat showing the server as offline during maintenance and while its status loads
- [fix] Fix server chat loading forever when its history fails or the connection is down; it now shows an error with a retry
- [fix] Fix Discord timestamps in server chat showing only the date for the default and long date/time styles
- [fix] Fix the admin assistant panel crashing when the assistant suggests an embed or components it cannot preview

## v1.84.1 (2026-12-02)

### @createrington/server (1.84.0 → 1.84.1)
- [security] Stop the Discord entity scrape when two roles or channels map to the same key, instead of silently rebinding one. Action needed: rename one of the two prod roles named "new role", or the prod deploy fails
- [security] Stop one FAQ regex pattern from freezing the app on a Discord message; patterns now run on RE2, which has no lookarounds or backreferences. Action needed: rewrite any FAQ regex entry that uses them, it is skipped until then
- [security] Remove the unused public `servers.list`, `servers.get` and `players.get` procedures, which exposed the Minecraft host's IP and player locations
- [security] Rate limit the donation checkout, cancel, reactivate and subscription calls per user, the public command list per IP, and the avatar route on its own
- [security] Snap requested avatar sizes up to 8, 16, 32, 64, 128, 256 or 512 pixels
- [security] Require a trusted origin on `POST /api/messages`
- [security] Stop a burst of socket connections from one IP getting past the per-IP connection cap
- [security] Escape markdown and masked links in train names and usernames in the train crash notification
- [security] Stop granting new database tables to the `claude_readonly` role before the deploy's grant sync has run, and fail the deploy when that sync fails
- [fix] Fix a player ending up with two monthly subscriptions, both billed every month, after paying checkouts opened in two tabs
- [fix] Fix players shown offline on the website, and skipped by vote rewards, for a whole session after rejoining from a missed leave
- [fix] Fix a session whose leave was missed being recorded as lasting until the player's next join
- [fix] Fix a player's playtime totals disappearing after an admin moves them to another Minecraft account (earlier moves are not repaired)
- [fix] Fix a double-clicked Unban or Remove strike, or one racing the expiry sweep, applying twice with duplicate audit entries and notifications
- [fix] Fix an expired ban showing as lifted while the player stayed banned in game when the in-game pardon failed; the next sweep now retries it
- [fix] Fix an older ban expiring under a newer active one pardoning the player in game
- [fix] Fix structure-pack rotation deleting library jars the main modpack also ships, and leaving jars of mods removed from the live pack installed
- [fix] Fix an interrupted mod download leaving a truncated jar in the structure-pack cache that the next rotation installed on the server
- [fix] Fix a gallery rejection or withdrawal overwriting a submission that was approved at the same moment and deleting its image
- [fix] Fix the public gallery dating and ordering screenshots by approval instead of submission; `public.gallery.list` returns `submittedAt` in place of `publishedAt`
- [fix] Fix train crash notifications not being sent for a train with many passengers or a blank name
- [fix] Fix bans, account deletions, inactivity removals, demotes and supporter roles silently skipping the Discord step when Discord was unreachable or another guild was cached
- [fix] Fix the in-game top-1 rank staying with a former holder who left the Discord server or lost the role
- [fix] Fix failed object storage deletions of gallery and top-role images being reported as successful
- [fix] Fix a slash command disappearing from Discord, with the deploy still green, when its module failed to load
- [fix] Fix a deploy that fails at the build, migration or command registration leaving production half-updated with new commands or a new frontend
- [fix] Fix the app keeping running half-started when a required service fails to start; it now exits and restarts
- [fix] Fix the dev deployment importing production's player stats into the dev database
- [fix] Fix a planning item delete possibly leaving no audit log entry
- [change] Refuse adding or removing mods on the active structure pack; clear or rotate it first
- [change] Shorten the labels of Discord buttons (waitlist, tickets, links, command guide); messages already posted keep the old labels until they are re-sent
- [remove] Remove the unused admin `balance.get`, `balance.bulkAdjust`, `strikes.list`, `bans.list` and `playtime` procedures
- [chore] Generate `string[]` types for text array columns in the DB codegen, and fail clearly on enum array columns
- [chore] Clear every `pnpm audit` finding by bumping engine.io, ws, cross-spawn, glob, minimatch and tar, ignoring only the tar advisories that need tar 8
- [chore] Run the unit tests in CI on the hetzner runner

### @createrington/client (0.2.104 → 0.2.105)
- [add] Add DaCrazyRaccoon and Voidversa to the team page, with a cookie-hunting raccoon and a fall through void portals on hover
- [change] Restyle toasts as block panels that match the buttons, with a close button on every toast
- [change] Shorten button labels and other interface strings across the site, such as a bare "Delete" or "Add" under a heading that already names the item
- [change] Show the server's verdict on a FAQ regex pattern in the FAQ dialog, naming the syntax it does not support
- [change] Hide Add and Remove on the mods of the live structure pack
- [fix] Fix saving a modpack's settings in the workshop admin switching its server-pack guard back off
- [fix] Fix approving a gallery submission paying a reward after the dialog showed the author's weekly cap as reached
- [fix] Fix the SSO consent screen not listing that an app receives the player's owner status
- [fix] Fix admin pages showing a second Add button in their empty state and too much space between button icons and text
- [chore] Bump react-router to 8.5.3, which clears its audit advisories
- [chore] Link `@formkit/auto-animate` to the client's React, so a filtered server install no longer breaks the workshop page in tests and builds

### @createrington/shared (1.19.3 → 1.19.4)
- [add] Add `SSO_SCOPES`, `SsoScope` and `SsoSharedData` to `@createrington/shared/auth`, the scope list the server and the consent screen share
- [refactor] Turn `AuthRole` from an enum into a string union with an `AUTH_ROLES` list; use `"admin"` where code wrote `AuthRole.ADMIN`

### @createrington/api-types (0.12.2 → 0.13.0)
- [change] Publish `AuthRole` as a string union instead of an enum; the sandbox and panel do not use it and need no change

## v1.84.0 (2026-11-28)

### @createrington/server (1.83.3 → 1.84.0)
- [add] Add an optional `size` in bytes to launcher releases, returned in the update answer so the launcher can refuse a larger download
- [add] Refuse a launcher release with `SIZE_MISMATCH` when its size differs from what its download URL announces
- [fix] Fix a player staying signed in to the launcher after an admin moves them to another Minecraft account
- [fix] Fix tRPC input validation failures answering with a generic message instead of the schema's own message (for example the accepted forms of a player ID)
- [security] Cap tRPC requests at a 1 MiB body and 50 calls per batch; the client splits its batches at the same shared limit
- [chore] Move to pnpm 12.23.0 and pin the Node runtime to `^26.13.1`, in the deploy workflows too

### @createrington/client (0.2.103 → 0.2.104)
- [fix] Fix server chat keeping the previous server's messages, unread count and highlights after switching servers
- [fix] Fix the admin player header always showing zero strikes; it now shows the active strike count
- [fix] Fix a lifted temporary ban showing a relative expiry instead of the date it expired
- [fix] Fix a strike being issued with a description of only spaces
- [fix] Fix the boost dialog snapping the units back to 1 while clearing the field, so a player can type a new count
- [fix] Fix iPhone and Android sessions in Settings being named after the wrong system
- [fix] Fix the changelog search not matching when the query has surrounding spaces, and "1 entries" in a prompt's entry limit
- [fix] Fix screen readers announcing every matching sidebar link as current instead of only the open page
- [fix] Name the icon-only buttons of chat, the embed builder, auto messages, stat search and boosts for screen readers
- [chore] Add a jsdom test harness (Testing Library, mocked backend and socket) with tests next to each file

### @createrington/shared (1.19.2 → 1.19.3)
- [add] Add `TRPC_MAX_BATCH_SIZE` under `@createrington/shared/trpc`, the batch limit both the server and the client apply

## v1.83.3 (2026-11-27)

### @createrington/server (1.83.2 → 1.83.3)
- [refactor] Replace `jsonwebtoken` with `jose` for every JWT the server signs and verifies; existing tokens stay valid
- [chore] Build, test and deploy on Node 26: CI and both deploy workflows read the Node version from a new `.node-version` file instead of pinning Node 22

## v1.83.2 (2026-11-26)

### @createrington/server (1.83.1 → 1.83.2)
- [fix] Fix the member-left notification pinging the admin role; it now posts as plain "👋 Member left" text without a role mention

## v1.83.1 (2026-11-26)

### @createrington/server (1.83.0 → 1.83.1)
- [fix] Fix monthly subscription renewals never being recorded as donations; every paid renewal after the first is now stored as its own donation
- [fix] Fix a failed supporter-role grant never being retried; it is tried again on a webhook replay, on the next renewal and when the donor joins or rejoins the guild
- [fix] Fix a ticket whose welcome message failed to send being left half-created: the channel and the row are discarded so the member can open a new ticket
- [fix] Fix a ticket closed without its closure message being stuck; closing it again (including `/ticket close`) re-posts the missing closure embed
- [fix] Fix inactivity cleanup runs overlapping: while one is in progress the hourly check skips and other runs are refused ("Cleanup Already Running")
- [fix] Fix FAQ, gallery and player prompt Discord handlers failing when an event arrives before their service is ready; they now wait for it
- [fix] Fix the embed builder sending or editing a Discord message with a deleted preset or one of the other kind (embed vs components)
- [fix] Fix embeds with only an author, footer or image being rejected as empty; the server and the builder now share one content check
- [security] Validate bulk balance adjustments: every player UUID must be a well-formed Minecraft UUID
- [fix] Fix the admin server activity heatmap bucketing hours in the database's time zone instead of the viewer's own
- [fix] Fix the player activity heatmap marking the wrong day as today near midnight; the response now carries the server's current day

### @createrington/client (0.2.102 → 0.2.103)
- [fix] Fix navigation disappearing when resizing across the mobile breakpoint: `useIsMobile` now follows the same `48rem` media query as Tailwind's `md`
- [fix] Fix a mixed tRPC query batch holding a 401 not refreshing the token, and REST errors losing their server message after a refreshed retry
- [fix] Fix stale data after admin and workshop changes such as player deletion, structure pack rotation and mod upvotes, and refresh the admin log after any mutation
- [fix] Fix emptied number inputs submitting 0 or NaN in the strike, auto-message interval, structure pack rotation and title generator forms
- [fix] Show an error with a retry instead of an empty state when loading fails in admin tools, the gallery, the leaderboard pickers and the embed builder sidebar
- [fix] Fix the embed builder losing unsaved work on import, accepting invalid clipboard data and incomplete buttons, and duplicating a preset past the name length limit
- [fix] Fix the admin gallery review queue letting Next go past the loaded page, and the maintenance dialog closing when the request failed
- [fix] Fix the admin player detail keeping tabs and dialogs from the previous player when navigating between players
- [fix] Fix the manifest import skipping the replace confirmation before the pack members had loaded
- [fix] Fix the title generator edge cleanup using the image height instead of its width for the row size, which corrupted non-square renders
- [fix] Fix leaderboards briefly showing another board's rows while switching, "1 hours" on top-role cards, and search inputs accepting longer text than the server allows
- [fix] Fix a saved guide step past the guide's current length showing a blank step
- [fix] Fix the structure packs page not refreshing when a rotation ends, and the portal overlay swallowing Escape from dialogs on top of it
- [fix] Fix the BlueMap hash sync rewriting the URL after leaving the map page
- [fix] Fix the changelog page losing its active-version tracking after a filter
- [fix] Fix skin runner keys staying held after the window loses focus

### @createrington/shared (1.19.1 → 1.19.2)
- [fix] Fix the embed content check ignoring author, footer and image; `hasEmbedContent`, `hasEmbedMessageContent`, `EMBED_EMPTY_MESSAGE` and `EMBED_PRESET_NAME_MAX` are now shared from here
- [add] Add the `leaderboard` module with the player and stat search length limits, so the client caps inputs at the same values the server validates
- [add] Add `today` to `RenderActivity` for the server-side current day

## v1.83.0 (2026-11-25)

### @createrington/server (1.82.0 → 1.83.0)
- [add] Add the tack comment widget for admins: `admin.overlay.get` returns where it loads from and `admin.overlay.token.get` signs a 15-minute host token for the signed-in admin
- [add] Return null from both tack widget endpoints unless `TACK_URL` and `TACK_JWT_SECRET` (with its `tack_sk_` prefix) are set, and always under `NODE_ENV=development`
- [fix] Fix the weekly inactivity warn cycle restarting its timer on every deploy; the last full run is now kept in the `inactivity_cycle_ran_at` setting
- [fix] Fix banned players being swept by inactivity; the inactivity clock now restarts when the ban ends
- [fix] Fix removed inactivity warnings disappearing with their deleted player, which left the admin Removed tab and counter empty
- [fix] Fix temporarily banned players being dropped from the resynced whitelist, which nothing re-added when the ban ended; only permanent bans are excluded now
- [fix] Fix two bans issued at once for one player both going through: the player row is locked before the active-ban check
- [fix] Fix a player who renamed their Minecraft account getting no session on join; the stored name is now updated unless another player still holds the new name
- [fix] Fix lost playtime when a session start failed to save, an orphaned session was closed before its own start, or leftover play ticks were not carried over to the next credit
- [fix] Fix the server-wide average session length averaging per-player averages; it now divides total playtime by total sessions
- [fix] Fix paged lists repeating or skipping rows that tie on the sort column
- [fix] Fix unexpected tRPC failures leaking internal error messages outside dev; they now return a generic message, and public server ID inputs are bounded to int4
- [fix] Fix unknown `/api`, `/trpc` and `/socket.io` GET paths returning the client HTML shell instead of a 404
- [fix] Fix websocket clients not seeing a server go offline when the playtime watchdog takes it down
- [fix] Fix `request:initial` never being answered when the request was invalid or failed; it now acknowledges with null
- [fix] Fix mod currency amounts with more than 3 decimals or below 0.001 being silently rounded; `/pay`, `/deposit` and `/withdraw` now reject them with a 400 (`createrington-api` 2.2.1)
- [fix] Fix mod currency `/pay` double-transferring when a timed-out request is retried; it now accepts an optional `idempotencyKey` and replays the stored response (409 for a different body)
- [security] Stop the mod currency `/history` endpoint from returning transaction metadata, which names the admin behind a balance adjustment
- [fix] Fix the gallery weekly reward cap being exceeded by approvals running at once, and clean up uploads when the reward lookup fails
- [fix] Fix rank-up announcements repeating when a member who left and rejoined gets back a rank they earned before
- [fix] Fix `/daily` and `/username` failing for unregistered users; they now reply "not registered", and a daily check that cannot run is reported as unavailable
- [fix] Fix a member who asks for a ticket twice at once getting two tickets, and `/ticket open` timing out
- [fix] Fix reopened tickets keeping a transcript that no longer covers the whole conversation; a fresh one is now made, also when the stored file is gone
- [fix] Fix leaving members' verification channels being kept depending on their waitlist state; they are now always deleted on leave
- [fix] Fix a failed Discord member lookup counting as "gone" in ghost member removal and the verification channel sweep; nothing is removed now
- [fix] Fix a waitlist entry being promoted after it had already left the queue
- [fix] Fix a registration reporting a failure when only the role swap failed after the player was saved; the member is told they are registered and admins are alerted
- [fix] Stop the dev deployment from running member cleanup, automatic role management and production-only Discord events on the shared production guild
- [fix] Fix the in-process render browser being throttled by the global and auth rate limits
- [fix] Fix structure pack rotation accepting an unknown timezone on save; a stored one falls back to UTC
- [fix] Run a structure pack rotation at boot when its time passed while the app was down
- [fix] Install the incoming structure pack before removing the outgoing one, and restore the mods directory when that removal fails mid-rotation
- [fix] Fix boosts of deleted players failing the refund while rotations are disabled; they are now dropped
- [fix] Fix new auto-messages all getting sort order 0; a new message now goes after the existing ones, which migration `0103` renumbers in their current order
- [fix] Fix subscription renewal dates showing the last invoice's period end; they now show the end of the current billing period
- [fix] Fix launcher downloads of a storage file the sandbox no longer keeps failing permanently; the file is marked for recheck so its source is looked up again
- [fix] Fix modpack release snapshots not being recorded when uncached projects cannot be fetched, and concurrent resends replacing the files more than once
- [fix] Retry a failed first changelog attempt of a modpack release for a day
- [fix] Fix forced modpack manifest reads within ten seconds of each other returning the older stored manifest; they now share the result of the running read
- [fix] Fix a stats import requested during a running one being dropped; it now runs once the first ends
- [fix] Fix an unresponsive game host holding the stats import lock forever; it is released after ten minutes
- [fix] Fix launcher token denials being lost when Redis is briefly unreachable; denials are written to and read from both Redis and process memory
- [remove] Remove the unused `/api/auth/sso/callback` route
- [chore] Pass the commit SHA to the client build in both deploy workflows

### @createrington/client (0.2.101 → 0.2.102)
- [add] Add the tack comment widget for admins, opened with Ctrl+M; personal data (balances, server addresses, sensitive settings) is masked from its screenshots
- [fix] Fix the admin assistant stream not running with the drawer closed, not reopening after a drop, and leaving the typing indicator on when a session ends
- [fix] Fix error boundaries staying on the error screen after navigating away, and stale route chunks after a deploy; a failed chunk load now reloads the page once
- [fix] Fix login redirects following any stored path; only internal paths are followed after login
- [fix] Fix paged tables showing an empty page after the last row of the final page is removed; they now go back to the last page
- [fix] Fix the rotation settings form saving defaults before the config loaded; it now saves only changed fields and picks the timezone from a list of IANA zones
- [fix] Fix the embed builder: a preset rename alone now enables save, and sending action buttons that the preset has not saved yet is refused
- [fix] Fix plan assignee changes overwriting each other; each change builds on the pending list and the picker locks while it saves
- [fix] Fix the workshop reject dialog opening empty instead of with the current reason and note
- [fix] Fix clearing a structure pack description not saving
- [fix] Fix the compare page keeping a stale contender error, and add a retry for load failures
- [fix] Fix the dashboard waiting forever on initial websocket data that never arrives; the request times out after 10 seconds and is retried
- [fix] Fix the admin inactivity Removed tab breaking for warnings whose player was deleted

## v1.82.0 (2026-11-25)

### @createrington/server (1.81.0 → 1.82.0)
- [add] Add multiple categories and subcategories per plan: join tables replace the single `category` and `subcategory_id` columns, and migration `0102` copies the existing values across
- [add] Require at least one category when saving a plan, refuse a subcategory outside the plan's categories, and match category filters on any plan that includes the value
- [add] Carry `categories` and `subcategoryIds` lists in the `/idea` board and admin chat plan actions
- [add] Add `first_message`, `last_message` and `user` options to `/idea` and `/issue`: a transcript can be a linked range of up to 500 messages, N messages ending at a link, or one author's messages
- [change] Rename the `from` option of `/idea` and `/issue` to `first_message`
- [security] Stop `/sso/authorize` from re-signing the caller's access token with a fresh expiry, which let a script keep access past bans, logout-all and account deletion
- [security] Allow only the owner to edit the Discord ID of, delete or ban an admin or the owner; a username-only edit of an admin is still allowed
- [fix] Fix a player edit that changes the Minecraft username keeping the old UUID; the player, whitelist entry, active temporary ban and Discord nickname now move to that account
- [fix] Refuse a player username edit when the name cannot be resolved, the lookup fails or it clashes with another player, naming the field that clashes
- [fix] Fix re-linking a player to a new Discord ID carrying the old account's sessions over, and move Discord-keyed rows (tickets, donations, waitlist, boosts and more) to the new id
- [fix] Fix deleted players' monthly donations continuing to bill; deletion now cancels their Stripe subscriptions and alerts the admins about any it cannot cancel or look up
- [fix] Fix a second monthly donation creating a subscription the site could neither show nor cancel; a monthly checkout is now refused while any subscription is live
- [fix] Count an `incomplete_expired` subscription as ended, also in MRR stats
- [fix] Fix scheduled structure-pack rotations ignoring paid boosts; a boost now stays open until a successful draw counts it, and boosts a draw cannot count are refunded
- [fix] Delete, without refund, the boosts stranded before the last successful rotation and drop `structure_pack_boost.cycle_start` (migration `0101`)
- [fix] Fix maintenance and monthly rotations scheduled more than 24.8 days ahead firing immediately, and cap scheduled maintenance at 90 days ahead
- [fix] Fix a vote reward being paid twice when its RCON command timed out; the vote now stays claimed with an `unconfirmed, check manually` reward error instead of being retried
- [fix] Fix the app shutting down when a Postgres connection drops; the error is logged and the broken connection is discarded
- [fix] Fix the app crashing with an uncaught `ECONNRESET` when the Minecraft server resets an RCON connection
- [fix] Fix a failed or overlapping registration leaving a whitelisted account with no player; an already registered Discord account is now refused up front
- [fix] Fix releasing a reservation expiring a registered waitlist entry
- [fix] Fix departed-member cleanup deleting players who are back; the sweep and the "delete now" button now re-check that the member is still gone
- [fix] Fix failed token refreshes counting against the login rate limit; `/api/auth/refresh` now has its own limit of 300 per 15 minutes per IP
- [fix] Fix the Admin role mentions on "Member left" and failed registration notices and the train-crash role mention rendering without pinging
- [fix] Fix auto-message timers of a deleted config running and logging an error every interval

### @createrington/client (0.2.100 → 0.2.101)
- [add] Add multiple categories and subcategories to the admin Planning page: a checkbox per category in the plan form, and a badge for each on cards and the plan page
- [fix] Fix failed token refreshes logging users out; network errors, 408, 429 and 5xx now keep the session and retry, and only a rejected refresh signs out
- [fix] Fix the donate page allowing a second monthly subscription; the Monthly tab is disabled while a subscription is shown
- [fix] Fix the maintenance date picker building its minimum time in UTC instead of local time, and limit it to 90 days ahead
- [fix] Fix the player page pointing at the old UUID after a username edit moves the player to another account; the edit dialog now explains that the UUID and whitelist follow the account
- [change] Rotate the shared select chevron while the dropdown is open

### @createrington/shared (1.19.0 → 1.19.1)
- [add] Add `MAINTENANCE_MAX_LEAD_DAYS` and `MAINTENANCE_MAX_LEAD_MS` to `@createrington/shared/maintenance` for the 90-day maintenance scheduling cap

## v1.81.0 (2026-11-23)

### @createrington/server (1.80.1 → 1.81.0)
- [add] Add the planning board backend, exposed to every admin as `admin.planning`: plans with a category, a status (draft, open, approved, denied), comments and up to 20 assigned admins
- [add] Write a full revision on every plan save, refuse a save based on a stale revision, and allow restoring earlier revisions
- [add] Filter plan lists by status, category, subcategory, assignee and search with per-status counts, and seed 15 subcategories
- [add] Add the `/idea` admin command: a Claude automation session turns the last 1-500 channel messages (or everything since a linked message) into a draft plan or a comment on an existing plan
- [add] Paginate and filter `owner.launcherReleases.list` by platform, optional status and version search, 20 per page, newest publish first
- [fix] Fix `/money` failing with a generic "Balance Error" for unregistered users; they are now pointed to `/register`, and a registered player with no balance row sees $0
- [fix] Fix `/pay` accepting fractional amounts; `amount` is now a whole-dollar integer of at least 1
- [fix] Format amounts the same way in `/money`, `/pay`, `/daily`, `/history`, `/profile` and `/compare`
- [fix] Fix `/leaderboard refresh` throwing a generic interaction error for a leaderboard that was never posted or whose message was deleted; it now points to `/leaderboard create`
- [fix] Fix the ticket Reopen button showing "This interaction failed" after a successful reopen
- [fix] Fix two concurrent closes of one ticket both passing
- [fix] Fix donations being marked `supporter_role_granted` before Discord actually granted the role, and a failed Stripe subscription lookup being read as "no subscription"
- [fix] Fix structure pack imports leaving an empty pack behind when adding its mods failed, and reporting every error as "skipped" (other failures are now returned as `failed`)
- [fix] Fix daily reward results leaking internal claim errors and server-locale times into the in-game player message
- [fix] Fix the admin server list showing the player count as the session count; it now sums the real sessions
- [fix] Fix an unknown server id on the admin server page answering BAD_REQUEST instead of NOT_FOUND
- [fix] Fix a concurrent duplicate admin promote answering 500 instead of a 409 conflict
- [security] Log a raw request body (such as the Stripe webhook payload) by its size instead of its bytes when a request fails
- [security] Cap the size of content downloads (changelog icons, modpack manifest zips and gallery attachments) even when the server does not declare a length
- [change] Replace `/notification-panel` and `/server-panel` with `/role-panel` presets (Notifications, Testing). Action needed: re-post old panels with `/role-panel preset:<name> message_id:<id>`
- [remove] Remove the unused `GET /api/auth/status` endpoint (`/api/auth/me` answers the same)
- [remove] Remove the `DISCORD_MAIN_BOT_WEBHOOK_ID`, `ASSETS_URL` and `LOCAL_SERVER_IP_ADDRESS` env vars
- [remove] Remove the unused API docs generator and its deploy step, and the dead `migrate-users`, `import-pending-votes`, `env-gen`, `import-find` and `generate-structure` scripts
- [refactor] Move the admin chat JSON calls (enabled, sessions, messages, end, history) to `admin.chat` tRPC procedures; REST keeps only the stream
- [refactor] Store closed value sets as Postgres enums built from shared constants; migration `0099` deletes balance transaction, reward claim and ticket action rows whose value is outside the set
- [refactor] Make `admin.created_at` a non-null `timestamptz` and `admin.vanished` non-null
- [refactor] Rework the query and repository layer: `find*` returns null and `get*` throws, paged reads return `{ rows, total }`, and repositories keep persistence only
- [refactor] Give every registered service one `initialize` / `shutdown` lifecycle, and move ban, admin role, account, auto-message and structure pack orchestration out of routers into services
- [refactor] Apply one tRPC convention (`list` / `get` / `create` / `update` / `delete`, `{ items, pagination }` for paged lists) and one Express route shape (`route()`, `validate()`)
- [refactor] Give every Discord button and modal one custom-id definition (existing ids unchanged), and share one Minecraft server registry and one username rule (1-16 characters)
- [chore] Add an ESLint rule that only `config/` reads env, and replace a queued dev deploy when a newer merge lands

### @createrington/client (0.2.99 → 0.2.100)
- [add] Add the admin Planning page (`/admin/planning`): plan cards under Draft / Open / Approved / Denied tabs with search and filters, and a detail page with comments, assignees and revision history
- [add] Let the admin chat propose new plans and plan edits as preview cards that write nothing until the admin clicks Apply
- [add] Paginate and filter the launcher releases on the owner page: one platform tab at a time, 20 per page, with status and version search
- [add] Count Components V2 messages against Discord's 40-component limit in the embed builder: a counter shows the total, and save and send refuse an oversized message
- [fix] Fix public pages (home stats, gallery, leaderboards, workshop and others) showing an empty or "N/A" state when a query fails; they now show an error with a retry
- [fix] Fix unknown and bare `/admin` URLs rendering a blank page instead of the 404 page, and a crashed admin chat replacing the whole page instead of hiding itself
- [fix] Fix inline code in site chat and admin chat messages rendering unstyled
- [fix] Fix "log out everywhere" clearing the local session even when the server request failed; it now waits for confirmation and shows an error otherwise
- [fix] Fix the embed builder send and "update all" dialogs closing when the request fails
- [fix] Fix admin FAQ and waitlist searches not resetting to page 1 while typing, and drop the redundant Search buttons on admin lists
- [fix] Fix the admin player edit form rejecting 1- and 2-character Minecraft usernames
- [fix] Fix structure pack mod removal silently swallowing failed dependency removals; add, remove and import now name each mod or pack that failed
- [fix] Fix admin chat history failures going unreported, and a newly started admin chat being overwritten by an in-flight session refetch
- [fix] Fix the FAQ response counter measuring against 2000 characters instead of Discord's 4096-character embed description limit
- [fix] Fix the changelog page's dead RSS and JSON links (removed) and missing load error state
- [fix] Fix strike classifications showing raw enum values instead of labels
- [fix] Fix the donate page hiding a failed subscription lookup; it now shows a retry notice
- [fix] Fix the privacy policy describing email deletion requests; it now points to Settings and says deletion also removes you from the Discord server
- [change] Keep the other mode's draft when switching modes in the embed builder
- [change] Make site chat scroll like the admin chat
- [remove] Remove `VITE_API_URL`; every call is same-origin
- [refactor] Rebuild the app shell on layout routes with one nav section component and one shared status page behind the 404, error, login and unauthorized views
- [refactor] Put every admin and owner page on one shell (`AdminPage` header and breadcrumbs, one paged-table scaffold and filter bar, `useMutationToast` for mutation feedback)
- [refactor] Rebuild the embed builder on one reducer, and share a `DiscordTextarea` with auto-messages and FAQ
- [refactor] Move feature CSS out of `index.css`, route status and badge colours through tones, and share public page frames and helpers
- [refactor] Schedule the silent refresh from the token's own lifetime instead of a fixed 13 minutes, and never refresh on the OAuth endpoints

### @createrington/shared (1.18.1 → 1.19.0)
- [add] Add `@createrington/shared/planning` with the planning categories, statuses, length limits and title, body and comment schemas
- [add] Add shared value arrays and unions for balance transaction types, reward types, donation statuses, maintenance statuses, ticket actions, FAQ match modes and `AdminActionType`
- [add] Add `structurePackImportSchema` and the admin chat types
- [refactor] Rename `RefreshResponse` to `AuthSession`, add `DiscordAuthUrl`, share the embed and Discord message payload types, and drop the unused logout type

## v1.80.1 (2026-11-11)

### @createrington/server (1.80.0 → 1.80.1)
- [fix] Fix rejected admin chat stream requests reaching the widget as a generic 500; the upstream status and body are now forwarded as-is
- [fix] Stop the upstream admin chat request when the browser disconnects, including before claude-automation has answered
- [add] Log the Minecraft username and UUID of a launcher sign-in that is rejected with a 403, so support can tell which account was refused
- [chore] Replace axios with `fetch` in the Discord OAuth service, the `/issue` triage client and the admin chat proxy, and drop the `axios` dependency
- [chore] Forward only single string query values upstream in the admin chat proxy
- [chore] Prune 32 of the 38 pnpm security overrides that upstream ranges already satisfy; no resolved version changes and `pnpm audit` reports the same result

### @createrington/client (0.2.98 → 0.2.99)
- [add] Make the embed builder usable on phones and tablets: presets open in a left drawer, touch screens get finger-sized controls, and field and button rows stack on narrow screens
- [add] Focus the matching field when the image, thumbnail or footer is clicked in the embed preview
- [fix] Wrap long words in the embed preview instead of overlapping the next inline field
- [fix] Fix chat images, GIFs and videos overflowing the message column on phones and giving the chat a sideways scroll
- [fix] Fix the gallery not landing at the top on iOS after a page change; the scroll is now immediate instead of a smooth scroll racing the skeleton swap
- [fix] Fix the cramped field spacing in the embed builder's Save as new preset dialog
- [change] Add proper tab roles and arrow-key navigation to the player, server and workshop admin detail tab strips
- [change] Show relative dates in the Settings session list
- [remove] Remove the scoped `@radix-ui/react-*` packages (every primitive now comes from `radix-ui`) and the unused `sass` dependency
- [refactor] Give `Badge` tones and add a shared `PresenceBadge`, replacing hand-written status colours across the admin pages
- [refactor] Share one `SearchInput` across every search field with a single 300 ms debounce default (the CurseForge searches keep their own delay)
- [refactor] Consolidate formatters into `lib/format.ts`, `clamp` into `lib/math.ts`, downloads into `lib/download.ts` and clipboard writes into a `use-clipboard` hook that toasts on failure
- [refactor] Handle a 401 in one place for both the tRPC link and the ky client, which had drifted apart
- [refactor] Move every routed page and the server chat into `features/`; ESLint now forbids shared code from importing features
- [chore] Add a Vitest setup for the client; the root `test:unit` and the CI `test-unit` job now run client tests too

## v1.80.0 (2026-11-10)

### @createrington/server (1.79.0 → 1.80.0)
- [add] Post every `/issue` result to the admin notifications channel as well as the ephemeral reply, mentioning the admin who ran it and the channel it ran in

### @createrington/client (0.2.97 → 0.2.98)
- [fix] Fix the workshop Add Mods dialog running edge to edge on mobile: its fixed `max-w-2xl` width overrode the dialog's side margin on small screens
- [refactor] Share one `FormDialog` component across the admin player, owner, structure pack, workshop, waitlist, FAQ, prompt and auto-message dialogs in place of per-dialog copies

## v1.79.0 (2026-11-10)

### @createrington/server (1.78.1 → 1.79.0)
- [add] Add a party purge that removes players who left the server from their FTB Teams party in game, when a player is deleted and once a day, on the production deployment only
- [add] Add the `admin.parties.purge` procedure to run the party purge on demand; party owners are never removed and every removal writes a `REMOVE_PARTY_MEMBER` audit row
- [add] Add the admin-only `/issue` Discord command, which hands the channel's last N messages (default 50, up to 500) or everything from a linked message to a claude-automation triage session
- [add] Edit the `/issue` reply with the filed issue, an existing duplicate, or the reason nothing was filed; the command uses the existing `CLAUDE_API_URL` and `ADMIN_CHAT_SECRET`
- [add] Keep pending OAuth, SSO and launcher logins in Redis so they survive a restart, falling back to a bounded in-memory store while Redis is unavailable
- [add] Keep the parsed modpack manifest in Redis across restarts; a stored manifest of an older shape is treated as a cache miss and fetched again
- [fix] Fix a whitelist resync that could leave the server with an empty whitelist when writing `whitelist.json` failed
- [fix] Refuse a whitespace-only reason for a bulk balance adjustment
- [refactor] Split the large curseforge, modpack, workshop, launcher pack and waitlist services into focused modules; no behaviour change
- [refactor] Type `any` at its source across the server and use the shared `AuthRole` and generated `TicketStatus` instead of server copies
- [chore] Pin `discord-html-transcripts` to exactly 3.2.0 instead of `^3.2.0`
- [chore] Bump tRPC to 11.24 (and `@createrington/api-types` to 0.12.1 to match)
- [chore] Lint the server, its tests and scripts with type-aware typescript-eslint rules, forbid `console` outside config, and generate the DB and server types before linting in CI

### @createrington/client (0.2.96 → 0.2.97)
- [change] Refresh related lists and stats together after admin and donation mutations
- [fix] Fix the admin player list staying stale after an inactivity cleanup or resolve-and-remove run
- [add] Add a Purge action to the admin Parties page that runs the party purge for the selected server and reports how many members were removed or failed
- [add] Serve a static Steve head at `/assets/skin/steve-head.png` as the default player avatar
- [refactor] Move the client to tRPC's TanStack React Query integration (`@trpc/tanstack-react-query`, TanStack Query 5.106)
- [refactor] Share one stat card, one set of loading, error and empty states, one spinner and shared Minecraft avatars across the client in place of per-page copies
- [chore] Lint the client with type-aware typescript-eslint rules

## v1.78.1 (2026-11-05)

### @createrington/server (1.78.0 → 1.78.1)
- [security] Stop sending the helmet Content-Security-Policy header; nginx is now the single source of the CSP. Action needed: nginx must send the policy on every environment before deploy
- [chore] Drop unused dependencies (`resend`, `sanitize-html`, `chalk`, `ora`, `@types/sanitize-html`, `@types/socket.io`)

### @createrington/client (0.2.95 → 0.2.96)
- [change] Rebuild the team page idle animations: members play weighted idle gestures over a gentle sway, glance at their neighbours, and no longer idle according to their podium position
- [fix] Fix scrolling over team cards being held up and the scroll-blocking listener warnings on the team page
- [security] Remove the `<meta>` Content-Security-Policy from `index.html` now that nginx sends the policy as a response header
- [remove] Remove the legacy `auth_token` localStorage cleanup on login and logout; the access token has lived in memory since the refresh-cookie migration
- [refactor] Load icon animations lazily by upgrading to `@createrington/icons` 0.6.0 and wrapping the app in `AnimatedIconProvider`
- [chore] Drop unused dependencies (`react-hook-form`, `@hookform/resolvers`, `lightweight-charts`) and silence zod's comment-annotation warnings in the Vite build

### @createrington/shared (1.18.0 → 1.18.1)
- [remove] Remove unused exports: the `template-schemas` and `template.types` example files, `GallerySubmissionStatus`, and `LauncherErrorResponse`

## v1.78.0 (2026-11-05)

### @createrington/server (1.77.0 → 1.78.0)
- [change] Stop storing a blocked pack file as manual when the gateway could not check it against every source; the lookup fails and is retried next time
- [add] Add the `owner.contentGateway.budget.get` procedure, returning the gateway's CurseForge and Modrinth calls this minute, active 429 holds and up to 90 days of daily counts
- [remove] Remove the `owner.curseforgeCalls.list` and `owner.curseforgeBudget.get` procedures along with the app's own CurseForge budget, call counter, content caches and Modrinth client
- [refactor] Route every CurseForge and Modrinth call through the content-gateway service, which now owns the per-minute budget, 429 holds, call counting and response caching
- [refactor] Resolve blocked pack and launcher content files through the gateway's resolve endpoint
- [refactor] Read a Minecraft version's required Java major version from the gateway's Mojang version lookup instead of calling Mojang's manifest directly
- [chore] Replace `CURSEFORGE_API_KEY` and `CURSEFORGE_LAUNCHER_CALLS_PER_MINUTE` with `CONTENT_GATEWAY_URL` and `CONTENT_GATEWAY_TOKEN`. Action needed: set both before deploy, or CurseForge and Modrinth features are disabled

### @createrington/client (0.2.94 → 0.2.95)
- [change] Replace the CurseForge card on the owner launcher releases page with a Content gateway card showing CurseForge and Modrinth calls, holds and per-day counts

## v1.77.0 (2026-11-05)

### @createrington/server (1.76.0 → 1.77.0)
- [add] Pay vote rewards immediately when the voter is online, instead of waiting for the player's next join or the periodic sweep
- [chore] Move deploy paths, file owner, public URLs, Maven repo, npm registry and Infisical project ID from the deploy workflows into Gitea variables; deploy jobs fail up front when one is empty

## v1.76.0 (2026-11-03)

### @createrington/server (1.75.1 → 1.76.0)
- [add] Add the `/tag` Discord slash command with `/tag code`, `/tag team` and `/tag player`, each replying with a screenshot of the team tag, its design code and an "Open in the editor" button
- [add] Add `searchTagged` query to `ServerPartyQueries` for autocomplete in `/tag team`, returning parties with a tag code whose name or tag matches the input
- [add] Add `/render/tag` route that validates and normalizes a design code for the client-side tag render page
- [add] Add transparent background support to the Puppeteer screenshot service via an `omitBackground` option, used by the tag render
- [fix] Escape markdown in team names, player names, and user input that `/tag` echoes back in error and success embeds, preventing formatting injection
- [fix] Stop `/tag team` rendering an arbitrary match when multiple teams share the same tag; it now asks the user to pick from the autocomplete suggestions

### @createrington/client (0.2.93 → 0.2.94)
- [add] Add `/render/tag` page that renders a team tag at 12x zoom on a transparent background for Puppeteer screenshot capture, gated on plate asset readiness

## v1.75.1 (2026-11-02)

### @createrington/server (1.75.0 → 1.75.1)
- [fix] Fix ticket channel lock failing on close for creators not in Discord's permission cache
- [chore] Add a `branch:done` script that checks out `dev`, fetches and fast-forwards (or merge-updates) from origin, and deletes the finished feature branch

## v1.75.0 (2026-11-02)

### @createrington/server (1.74.0 → 1.75.0)
- [add] Add the admin votes tool backend: vote stats, a top voters ranking, and a paginated vote list with username search and paid/pending/unlinked status filtering
- [add] Add owner-editable vote reward commands, replacing the hardcoded ones with per-vote and after-payout command templates that support {player} and {count} placeholders
- [fix] Treat "No entity was found" and "No targets" RCON responses as failed reward commands, so the reward retries on the voter's next join
- [fix] Restrict the {count} placeholder to after-payout commands only, since the count is not known during per-vote execution
- [fix] Name the failure reply messages for easier log reading

### @createrington/client (0.2.92 → 0.2.93)
- [add] Add the admin votes tool page with stat cards, a top voters ranking with all-time and 30-day tabs, and a paginated vote history with username search, status filter and reward error tooltips
- [add] Add an owner-editable reward commands card to the admin votes tool page, with per-vote and after-payout command lists

## v1.74.0 (2026-11-01)

### @createrington/server (1.73.0 → 1.74.0)
- [add] Receive server-list votes over NuVotifier protocol v2, announce registered voters in the Minecraft chat Discord channel, and keep votes for usernames that have not registered yet
- [add] Add in-game vote reward payouts over RCON: a $10 bill and 500 XP per vote with a private thank-you message, paid on the player's next join to a reward server or by a periodic sweep
- [add] Add the `player_vote` table tracking every received vote with its voter, service, timestamp, player link and reward status; redelivered votes are deduplicated
- [add] Add a vote query class with `record`, pending vote reads, `linkUsername` for attaching unlinked votes on registration, and a `getTopVoters` ranking
- [add] Add an `onServiceCreated` hook to `PlaytimeManagerService` that fires for every existing and future playtime service, used by the vote reward service
- [add] Add a pending votes import script that reads the Votifier mod's `pending_votes.json` and records every vote in `player_vote`, for cutover from the mod-based reward system
- [add] Add `VOTIFIER_HOST`, `VOTIFIER_PORT`, and `VOTIFIER_TOKEN` env vars; the listener and reward service only start when port and token are configured
- [fix] Fix votes for a username that registers later never being linked; registration now attaches all prior unlinked votes to the new player

## v1.73.0 (2026-11-01)

### @createrington/server (1.72.0 → 1.73.0)
- [add] Add the OPAC claimed chunk sync endpoint (`POST /api/parties/claims`), which receives full snapshots of every claimed and forceloaded chunk and skips the write when nothing changed
- [add] Add `server_party_claim` and `server_party_claim_sync` tables storing per-chunk claim data and per-server sync metadata
- [add] Add claim block grouping that joins touching chunks of the same owner and dimension into contiguous blocks with bounding boxes, chunk counts and forceload counts
- [add] Add admin tRPC procedures `claims` (per-dimension chunk totals for a party) and `claimBlocks` (all chunks grouped into touching blocks with their owning party)
- [add] Add parties claims API spec for the Java mod library generator, bumping `createrington-api` to 2.1.0
- [remove] Remove the `/api/render/skin` route, replaced by the public `/api/skin/:player/pose/:pose` route which the render pages now use directly
- [fix] Fix Java mod library generator producing non-nullable inner types for array items, causing null list elements to fail deserialization
- [fix] Offer only Opus 5.5 in the admin chat model allowlist, dropping the previous Sonnet 4.6 and Opus 4.8 entries
- [refactor] Serve render page figures from the public pose route instead of the loopback-only `/api/render/skin` endpoint
- [refactor] Skip the pose rate limiter for in-process render page requests
- [refactor] Log the normalized peer address and proxy status when a non-loopback request is rejected by the server IP middleware
- [chore] Bump follow-redirects to 1.16.2, qs to 6.16.1+, glob to 14.x, and minimatch to 11.x via pnpm overrides to clear all audit advisories

### @createrington/client (0.2.91 → 0.2.92)
- [add] Add a claimed chunks dialog to the admin parties tool showing the server's chunks grouped into blocks by owning party, with a chunk grid, forceload markers and click-to-copy teleport commands
- [add] Show claim snapshot sync timestamp on the parties page alongside the existing party sync time
- [remove] Remove the `useStickyValue` hook, fully replaced by the primitive-level content freezing
- [fix] Offer only Opus 5.5 in the admin chat model picker, and make the picker non-interactive when only one model is available
- [refactor] Freeze dialog content during the close animation in the Dialog, AlertDialog and Sheet primitives, replacing per-dialog `useStickyValue` guards

## v1.72.0 (2026-10-30)

### @createrington/server (1.71.0 → 1.72.0)
- [add] Add party team tag codes as `tagCode` to all Discord render card endpoints (profile, compare, activity, top, records)
- [add] Add `getMemberTagCodes` query to `ServerPartyQueries` that batch-fetches design codes for tagged parties the given players belong to

### @createrington/client (0.2.90 → 0.2.91)
- [add] Add `RenderTeamTag` component that draws party team tag plates on canvas at arbitrary pixel heights for the Discord render cards
- [add] Show party team tags next to player usernames on all render pages (profile, activity, compare) and above names on podium cards (top, records)
- [fix] Fix plates that appeared blank until a re-render when their textures were already loaded
- [refactor] Gate all render pages on plate asset readiness via `useRenderPlatesReady` hook so Puppeteer does not screenshot before team tags have loaded

## v1.71.1 (2026-10-30)

### @createrington/client (0.2.89 → 0.2.90)
- [fix] Fix shuffled team tag plates caused by concurrent renders

## v1.71.0 (2026-10-29)

### @createrington/server (1.70.0 → 1.71.0)
- [add] Add a player avatar route (`GET /api/skin/:player/avatar`) that serves flat 2D player heads as cacheable PNGs, with a configurable size and an mc-heads fallback on failure
- [add] Accept a Minecraft username (in addition to UUID) on the skin avatar and pose routes, resolved to a registered player's UUID
- [add] Add a username resolver backed by skin-api's `resolve` endpoint (hits cached 24h, misses 1h), replacing the removed Mojang API integration
- [change] Always render a posed figure for the `/skin` command (defaulting to idle), removing the mc-heads body fallback
- [remove] Remove the `mojang-profile.ts` utility and its direct Mojang API calls, replaced by the skin-api username resolver
- [refactor] Centralize mc-heads and player image URL builders into `skin-api/urls.ts`
- [refactor] Point Discord embed thumbnails (activity, profile, seen, leaderboard, role notifications) at the app's own avatar route instead of mc-heads.net
- [chore] Skip request logging and global rate limiting for the high-traffic `/api/skin/` prefix

### @createrington/client (0.2.88 → 0.2.89)
- [remove] Remove the mc-heads avatar, body, and skin URL helpers from `external-urls.ts` (only the raw skin URL for the team tag editor remains)
- [refactor] Replace all mc-heads.net and mineatar.io image URLs with the app's own `/api/skin` avatar and pose routes

## v1.70.0 (2026-10-29)

### @createrington/server (1.69.0 → 1.70.0)
- [refactor] Switch player registration from playerdb.co to skin-api's internal listener for Minecraft account resolution
- [refactor] Remove the `SKIN_API_KEY` env var and API key authentication for skin-api, since the internal listener is loopback-only
- [chore] Bump `createrington-skin-api` from 2.15.0 to 2.16.0

### @createrington/client (0.2.87 → 0.2.88)
- [chore] Bump `createrington-skin-api` from 2.15.0 to 2.16.0

## v1.69.0 (2026-10-29)

### @createrington/server (1.68.0 → 1.69.0)
- [add] Add the FTB Teams party sync endpoint (`POST /api/parties/sync`), which receives full party snapshots from core and removes parties missing from the snapshot
- [add] Add `server_party`, `server_party_member`, and `server_party_ally` tables with the `party_member_rank` enum, replacing the OPAC-based forceload and ally tables
- [add] Add admin party tRPC procedures (`stats`, `list`, `members`, `playerStatus`) serving the synced parties to the admin pages and the player detail party tab
- [add] Add party query classes with `getOverview`, `getStats`, `getForMember`, `getForAlly`, `searchByName`, and member/ally queries joined with player names
- [change] Retire the OPAC ally, chunk, and forceload sync endpoints (`/api/allies/sync`, `/api/chunks/sync`, `/api/forceloads/sync`) and their database tables
- [change] Rename the admin parties totals procedure from `kpis` to `stats`
- [chore] Seed FTB Teams parties in the test data instead of the dropped OPAC tables

### @createrington/client (0.2.86 → 0.2.87)
- [add] Add page turning to the gallery lightbox: stepping past the last or first item on a page opens the adjacent page, with keyboard arrow support
- [add] Rebuild the admin parties page on the synced FTB Teams parties, with a searchable, sortable table and an expandable members panel with rank badges
- [add] Rebuild the player detail party tab to show the player's party with rank, team tag, description, member list, and the parties they are an ally of
- [add] Add a reusable `TeamTagPlate` component that parses a design code and renders the tag plate with click-to-copy
- [fix] Turn the gallery page synchronously from the cache and keep the lightbox chevrons focusable while a page turn is in progress

### @createrington/shared (1.17.0 → 1.18.0)
- [add] Add `PARTY_MEMBER_RANKS` constant and `PartyMemberRank` type for the FTB Teams party member rank enum (`owner`, `officer`, `member`)

## v1.68.0 (2026-10-28)

### @createrington/server (1.67.4 → 1.68.0)
- [add] Add launcher sign-in through Mojang, with refresh token rotation, theft detection and a token denylist
- [add] Add owner-managed launcher packs (the `launcher_pack` table) with a slug, source, position and enabled toggle
- [add] Add launcher file resolution that tries a CurseForge direct link, Modrinth by SHA-1, the CurseForge CDN (feature-flagged), sandbox storage, then manual download
- [add] Add a cached CurseForge content proxy for the launcher: search, categories, project details, file listings, changelogs and fingerprint matching
- [add] Add launcher release management: CI publishes pending versions (valid semver, reachable download URL, strictly newer) and the owner releases or withdraws them
- [add] Add a `required` flag on launcher releases that refuses older launchers with an `UPDATE_REQUIRED` error
- [add] Stop offering launcher versions whose files CI reports as pruned from the bucket
- [add] Add optional structured notes (a summary plus typed changes) to launcher releases, shown on the admin page
- [add] Add Linux support for launcher releases, with one row per version and a download button per platform on the admin page
- [add] Add sandbox pack snapshots: the sandbox reports one via `prepareRelease`, and the server resolves its client files and retires the previous snapshot
- [add] Notify the owner on Discord when files of a pack snapshot lack download sources
- [add] Add an optional Redis connection for short-lived state that never blocks startup and falls back to in-memory stores when Redis is unreachable
- [add] Keep the counts of every rate limiter (auth, internal SSO, mod currency, message sends) in Redis when it is up and in memory when not
- [add] Add a `DailyCounter` that tracks per-UTC-day event counts across processes via Redis
- [add] Add a per-minute CurseForge call budget shared across processes, with 429 back-off and `Retry-After` headers when the budget is spent
- [add] Show the owner a daily CurseForge call counter on the launcher page
- [add] Add a Modrinth file lookup service (`findModrinthFilesBySha1`) for resolving CurseForge-blocked files by their hash against the Modrinth v2 API
- [add] Add a Discord notice in the admin notifications channel on the first boot of a new app version, with counts of each change kind
- [add] Add `KeyValueStore` with memory, Redis, and fallback implementations, read-through cache-miss loading with dedup, and amortized expired-entry sweeps
- [add] Add rate limiting on message sends (20 per minute per user) and data exports (one per five minutes per user)
- [change] Stop including staff-only fields in the data export
- [add] Add `launcher_pack`, `launcher_release`, `auth_launcher_session`, and `curseforge_file` tables with their enums, indexes, and query classes
- [add] Add multi-column `orderBy`, `countBy`, bulk `upsertMany`, `createMany` with `onConflict: "ignore"`, and `updateAllAndReturn` to the base query class
- [add] Add a compile-time `IdentifierArg` guard that rejects non-identifier keys in single-row query lookups, with a runtime backstop
- [fix] Fix concurrent refresh token rotations revoking the entire session family, and stop a grace-period replay after logout from revoking anything
- [fix] Fix a concurrent duplicate Stripe checkout webhook creating two donation rows
- [fix] Fix redaction of secrets in logged error request bodies only checking top-level keys: `redactSensitive` now recurses into nested objects and arrays
- [fix] Fix OAuth codes and tokens leaking into logged request URLs by redacting `code`, `state`, `token`, and `sig` query parameters in the request logger
- [fix] Fix malformed or oversized request bodies returning 500 instead of 4xx
- [fix] Fix mc-server file paths that escape the data directory by rejecting path traversal attempts
- [fix] Fix structure-pack mod links accepting arbitrary URL schemes by requiring http(s)
- [fix] Fix the `minecraftUuid` filter on the public players list not being validated, allowing arbitrary strings through to the query
- [fix] Fix mod currency requests not validating the recipient UUID or reason, and reject self-transfers whose UUIDs differ only in case
- [fix] Fix mod sync payloads accepting unbounded numbers on all sync endpoints (allies, chunks, forceloads, presence)
- [fix] Fix admin reasons having no length cap by adding shared max-length constants (ban: 300, strike: 1000, general: 500) enforced on both server and client
- [fix] Fix the in-game ban reason not being rebuilt when a failed unban re-bans the player, leaving the old reason in place
- [fix] Fix websocket subscriptions to unknown server IDs not being rejected
- [fix] Fix `NODE_ENV` defaulting to `development` when not set, which could mask missing configuration in production
- [fix] Fix server nicknames not showing in the web chat feed
- [fix] Fix Discord send errors from the admin chat being forwarded to the web client
- [fix] Fix maintenance enforcement stopping when the Discord bot fails to start by decoupling the maintenance service from Discord readiness
- [fix] Fix the `upsertMany` batch writing only the last row when multiple rows repeat the same conflict key, by deduplicating within each batch
- [fix] Fix auto message reordering silently accepting unknown message IDs
- [fix] Fix the CurseForge service falling back to a blank thumbnail by using the full logo URL when no thumbnail is available
- [fix] Fix launcher storage downloads that stall or run past a ceiling by aborting streams that stop producing bytes or exceed a size-proportional timeout
- [fix] Fix the session secrets and admin Discord IDs leaking through the user data export
- [fix] Fix workshop suggesters' Discord IDs being returned from user-facing workshop routes
- [fix] Fix the admin chat secret accepting values shorter than 32 characters
- [fix] Fix modpack delete being allowed when a launcher pack references it
- [fix] Fix readonly database role having access to launcher sessions and Stripe customer IDs
- [remove] Remove the unused waitlist email service and all its templates
- [remove] Remove the skin proxy route (`GET /api/skin/:uuid`), since the client loads skins from bundled assets
- [remove] Remove the dead `util:schema-info` and `test:e2e` scripts
- [remove] Remove the unused active-strike and ban-UUID list methods and the unpaged session history read
- [refactor] Move filtering, counting and ranking for violations, player activity, workshop summaries, modpacks and public player rankings into SQL, replacing per-row loops
- [refactor] Batch the dependency, CurseForge refresh, inactivity, and reconcile sweeps so each processes all due rows in one pass
- [refactor] Read modpack changelog diffs in two queries however many releases are asked, cached per release for five minutes
- [chore] Add a configuration option that disables all launcher routes, keeping the launcher off the production deployment while in testing
- [chore] Keep tests, scripts, and source maps out of the server build
- [chore] Add the `@redis/client`, `rate-limit-redis` and `semver` dependencies, and bump or patch several others for the dependency audit

### @createrington/client (0.2.85 → 0.2.86)
- [add] Add an admin Launcher page (behind `VITE_LAUNCHER_ENABLED`) with releases grouped by channel, per-platform download buttons and color-coded release notes
- [add] Add an owner Launcher Packs page to create, edit, order, enable, disable and delete packs
- [add] Add an owner Launcher Releases page to create, release and withdraw releases, edit their notes and require an update; pruned releases show no download links
- [add] Add the `ChangeTag` component for color-coded change-type badges, shared between the launcher page and the changelog
- [add] Add a `confirmToken` prop to `ConfirmDialog` that shows a "type X to confirm" input and disables the confirm button until the text matches
- [fix] Redesign the gallery lightbox as a full-viewport overlay with backdrop click to close, a pinned bottom navigation bar and a separately scrolling metadata panel
- [fix] Fix the gallery lightbox close button overlapping small images by anchoring it to the viewport corner
- [fix] Fix gallery lightbox navigation buttons shifting when credit text wraps
- [fix] Fix dialogs focusing their first button (often a destructive one) on open; they now focus the first text input instead
- [fix] Fix the estimated duration input not being clearable
- [fix] Fix protocol-relative URLs in admin chat assistant messages being treated as internal links
- [fix] Fix the hover lift animation on apply page figures
- [fix] Fix the close button rotation using a CSS layer instead of a transform
- [fix] Fix the OAuth redirect not preserving the URL hash, so deep links like `/admin/changelog#v1.66.0` survive the round-trip
- [fix] Fix launcher release status badge colors not being distinguishable
- [change] Enforce the admin reason max lengths on the ban, strike, balance adjust, delete, edit, and unban modals
- [refactor] Migrate the remaining manual toast pairs to `useMutationToast`, which now also supports structured `{ title, description }` messages
- [refactor] Replace string-cast socket event and subscription names with typed enum values across all context providers
- [refactor] Replace the hand-rolled pagination in the player audit tab with the shared `Paginator` component

### @createrington/shared (1.16.0 → 1.17.0)
- [add] Add `@createrington/shared/launcher` with the launcher API types: statuses, channels, platforms, sources, error codes, pagination, and the request and response shapes
- [add] Add `@createrington/shared/admin-reason` with `ADMIN_REASON_MAX_LENGTH` (500), `BAN_REASON_MAX_LENGTH` (300) and `STRIKE_DESCRIPTION_MAX_LENGTH` (1000)

## v1.67.0 (2026-10-27)

### @createrington/client (0.2.84 → 0.2.85)
- [add] Add the team tag editor at `/team-tag`, linked from the user menu, where a player with a Team Tag License designs their party's 4 character tab list plate
- [add] Guide the player through three steps: the tag, the plate and letter colours, and the design code they hand to an admin in game, who sets it for the whole party
- [add] Add a pixel-exact preview of the plate next to the steps: a close-up, the in-game line and the 1.21.1 tab list at GUI scale 2, 3 or 4
- [add] Show the preview above the steps on phones, with a sticky plate bar and Copy button
- [add] Add shareable design links: Copy link on the send step builds `/team-tag?design=<code>`, and opening it loads the design
- [add] Add a `/team-tag` link preview card showing team tag plates in different colours and fades, with its own title and description

### @createrington/server (1.67.3 → 1.67.4)
- [chore] Add the `util:render-og-team-tag` script that renders the team tag link preview card

### @createrington/shared (1.15.1 → 1.16.0)
- [add] Add `@createrington/shared/team-tag` with the design code parser and writer (core's `CRP1:` format and error messages) and the plate layout helpers

## v1.66.3 (2026-10-24)

### @createrington/server (1.67.2 → 1.67.3)
- [security] Bump multer to 2.5.0, sanitize-html to 2.18.1 and vitest to 4.1.12, and raise the undici and ip-address overrides to 6.29.1 and 10.7.4, for published advisories
- [security] Pin body-parser to 2.4.0 and every zod copy to 4.6.6 or newer, so `pnpm audit` reports no known vulnerabilities at any severity

## v1.66.2 (2026-10-21)

### @createrington/server (1.67.1 → 1.67.2)
- [security] Bump axios to 1.20.0 and sharp to 0.35.5 and pin several packages, clearing every critical and high `pnpm audit` finding on the server package

### @createrington/client (0.2.83 → 0.2.84)
- [security] Bump vite to 7.3.7 for the launch-editor advisory and pin source-map-js and brace-expansion, so the CI audit gate passes again

## v1.66.1 (2026-10-15)

### @createrington/server (1.67.0 → 1.67.1)
- [security] Fix any socket.io client being able to crash the server with a malformed `subscribe`, `unsubscribe` or `request:initial` frame; such frames are now rejected

## v1.66.0 (2026-10-10)

### @createrington/server (1.66.1 → 1.67.0)
- [add] Add a `/ticket remove` admin subcommand that revokes one user's access to the current ticket (not its owner's), also for users who have left the guild
- [fix] Fix users added with `/ticket add` keeping access to a ticket after it is closed, from both the Close button and `/ticket close`

## v1.65.3 (2026-10-08)

### @createrington/client (0.2.82 → 0.2.83)
- [add] Add Saidai_V to the team page as an admin with an explode hover animation, in which Tetsuoken picks up the arm that lands at his feet and waves it
- [change] Rework the team page hover animations: they blend in from and back to the idle pose, gain new effects, and the others look toward whoever is performing
- [fix] Fix team characters being cut off during idle and hover animations
- [fix] Fix the team row overflowing next to the sidebar on narrower windows; the owner now stands in the centre of a seven-member row
- [fix] Fix team members occasionally rendering with the default Steve skin by loading their skins from bundled assets instead of the skin proxy
- [remove] Remove the team member dialog: a desktop click no longer opens anything, and on phones the first tap plays the animation and the second stops it

## v1.65.2 (2026-10-04)

### @createrington/server (1.66.0 → 1.66.1)
- [chore] Bump `createrington-skin-api` from 2.14.0 to 2.15.0, which adds the `cuckooed` and `railroaded` poses to the `/skin` command and the skin and render endpoints

### @createrington/client (0.2.81 → 0.2.82)
- [chore] Bump `createrington-skin-api` from 2.14.0 to 2.15.0, which adds the `cuckooed` and `railroaded` poses to the render page and the compare hero

## v1.65.1 (2026-09-28)

### @createrington/client (0.2.80 → 0.2.81)
- [add] Add a flat view to the title generator that renders text straight-on instead of tilted, chosen with a view selector in the render settings panel
- [add] Add team member figures to the apply page: seven rendered Minecraft skins lean in around the enrollment card, with hover lift animations
- [fix] Fix the BlueMap page showing a broken iframe when the backend is down; it now shows an "unavailable" fallback
- [fix] Fix the portal animation on the dimensions page rendering with sub-pixel artifacts
- [remove] Remove unused Profile, ServerDetail, and ServerStatus placeholder pages and their route definitions

## v1.65.0 (2026-09-27)

### @createrington/server (1.65.1 → 1.66.0)
- [add] Show the estimated maintenance duration in Minecraft chat warnings, and a "back online" message when maintenance ends
- [add] Add `createMany` and `createManyAndReturn` batch inserts to the base query class, which split large batches at the Postgres parameter limit
- [add] Add a one-minute render cache for the records leaderboard screenshot to avoid redundant Puppeteer captures on concurrent `/records` commands
- [fix] Fix concurrent ticket creation being able to produce duplicate ticket numbers
- [fix] Fix a failed playtime heartbeat advancing the session without writing the daily, hourly and summary tables; the failed slice is now retried on the next heartbeat
- [fix] Fix command cooldowns allowing double-fires when the handler itself takes time; the cooldown now starts before the command runs
- [fix] Fix burst screenshot requests exhausting memory by capping open Puppeteer pages at five
- [fix] Fix owner donations list applying status filters after pagination instead of in the query, causing pages to return fewer rows than requested
- [fix] Fix forceload parent matching by lowercasing the player UUID before comparison
- [fix] Log failed maintenance-ended Discord sends instead of silently swallowing the error
- [remove] Remove the lottery system: the Discord slash command, the mod API endpoints (`/lottery/start`, `/lottery/join`) and the `lottery_participant` table
- [refactor] Evaluate role conditions from a single preloaded context per player, and batch-load all players for the daily sweep
- [refactor] Rank net worth in a single SQL query instead of loading all balances and players into memory
- [refactor] Aggregate donation stats in a single SQL query, and read subscription stats from one paged Stripe listing instead of a call per subscription
- [refactor] Replace sequential per-row inserts in ally and forceload sync with batched `createMany`/`createManyAndReturn` calls
- [refactor] Move top-player-by-playtime ranking from in-memory aggregation with N+1 player lookups into a single SQL query on the daily playtime table
- [chore] Add composite indexes on the playtime, session, balance transaction, chunk and workshop mod event tables, and drop redundant single-column ones
- [chore] Drop unused session metrics queries (peak concurrent, new vs returning) and their admin tRPC endpoints

### @createrington/client (0.2.79 → 0.2.80)
- [add] Add a Minecraft title generator admin tool for composing and exporting title images, with text and texture layers, a Createrington layout mode and a live preview
- [fix] Fix WebSocket reconnection: it now retries without limit and reconnects at once when the tab or network comes back
- [fix] Fix the compare hero layout shifting while player data loads
- [fix] Fix the compare "vs" badge drifting while the head-to-head score loads by anchoring its position independently of the score container
- [fix] Fix compare reroll landing both players on the same pose by only reselecting the side-b pose on a collision
- [fix] Fix the global loading screen not appearing during the silent token refresh, causing a flash of unauthenticated content
- [fix] Fix the home hero carousel loading all slide images upfront; only the first slide now loads eagerly
- [change] Render public pages without blocking on the silent auth refresh so unauthenticated visitors see content immediately
- [refactor] Split the chat composer into its own component so the entire chat no longer re-renders on each keystroke

### @createrington/shared (1.15.0 → 1.15.1)
- [remove] Remove unused socket events (`INITIAL_DATA`, `SUBSCRIBED`, `UNSUBSCRIBED`) superseded by the native socket.io reconnection rewrite

## v1.64.1 (2026-09-26)

### @createrington/server (1.65.0 → 1.65.1)
- [change] Change the admin balance adjust endpoint to take an explicit mode (add, remove, set) and a decimal dollar amount instead of a signed integer
- [fix] Fix transaction amounts returned as strings from the admin transactions list; the client now receives numbers

### @createrington/client (0.2.78 → 0.2.79)
- [change] Redesign the admin balance adjustment modal with add/remove/set tabs, a decimal dollar input, a live preview of the new balance, and descriptive success toasts
- [fix] Fix currency formatting in the admin player stats card and transactions tab, for consistent dollar-sign and decimal display
- [fix] Fix balance adjustment modal retaining stale input when reopened by remounting the component via a key increment on each open
- [fix] Add pointer cursor to the leaderboard stat picker button and command palette items so interactive elements visually indicate clickability

## v1.64.0 (2026-09-24)

### @createrington/server (1.64.0 → 1.65.0)
- [add] Add image-based application emojis for the three competitive top roles (The Unrivaled, The Sleepless, Capitalist)
- [add] Start hall of fame rank-up announcement headings with the role's application emoji when one is configured

## v1.63.0 (2026-09-24)

### @createrington/server (1.63.2 → 1.64.0)
- [add] Add the public leaderboards page backend: ranked boards for records, playtime, and balance, rankings for any Minecraft stat, and player activity heatmap data
- [add] Add a head-to-head compare endpoint that puts two players side by side across every stat they hold
- [add] Add the `player_minecraft_stat_key` and `player_minecraft_stat_total` tables holding per-player stat totals summed across servers, for rankings and stat search
- [add] Add the `discord_top_role` and `discord_top_role_reign` tables recording who holds each competitive top-1 role and the full history of every reign
- [add] Add `TopRoleHolderService`, which stores confirmed top-role holders with pre-rendered hero figures and retries failed renders on the next daily pass
- [add] Add `LeaderboardBoardService` serving minute-cached ranked snapshots, and `LeaderboardCompareService` building side-by-side stats from them
- [add] Add a live OG card for the leaderboards page painted from the current top-role holders and their stored hero figures
- [add] Add `/og/leaderboards.png` route serving the painted card as a cacheable PNG with a fallback redirect on render failure
- [add] Add `getPlayerActivity` to the playtime repository, combining the daily heatmap, streak, most-active-day, and live session logic
- [add] Render every hall of fame rank-up announcement at full width regardless of name length, using a new `fullWidthSpacer` builder helper
- [add] Add leaderboard and compare link buttons to the `/top` and `/compare` slash commands, deep-linking into the website
- [add] Add `searchStats` query on the stat key table for public stat autocomplete, returning only stats at least one player holds with holder counts
- [change] Merge the web Discord bot into the main bot: the separate `DISCORD_WEB_BOT` client is removed and web chat messages now go through the main bot
- [fix] Share the full guild member fetch across all callers with a 30-second cooldown per guild, retrying once on gateway rate limit errors
- [fix] Show the sender's Minecraft username on image-only web chat messages instead of sending them anonymously
- [fix] Retry a degraded leaderboards OG card after five minutes instead of caching it until the holders change
- [fix] Fix a missing role shifting figures into the wrong position on the leaderboards OG card
- [refactor] Move the OG card canvas helpers from the script-only `og-shared.ts` to `@/utils/og-card` so build-time scripts and the live card service share them

### @createrington/client (0.2.77 → 0.2.78)
- [add] Add the leaderboards page with a hero showing the three competitive title holders as posed skin figures that dock into their board cards on scroll
- [add] Add ranked leaderboard tables for records, playtime, and balance with paginated search and shareable board links
- [add] Add a "your rank" focus indicator with a crowning countdown to the leaderboard tables
- [add] Add rankings for any Minecraft stat through an autocomplete stat picker
- [add] Add expandable activity heatmaps on leaderboard rows: a player's daily playtime over the trailing year, current streak, most active weekday, and live session indicator
- [add] Add held-records panel on leaderboard rows listing every #1 stat a player holds with their total, holder count, and nearest competitor
- [add] Add a head-to-head compare page at `/leaderboards/compare` with a matchup bar showing board ranks and an every-stat table sortable by gap or combined total
- [add] Add a player picker command palette (cmdk) for the compare page with username autocomplete and board rank previews
- [add] Add Skin API promotional strip below both the leaderboards and compare pages
- [add] Add Leaderboards entry to the sidebar navigation
- [add] Add dev-only announcement table image tool at `/dev/announcement-table` for visualizing Discord announcement layouts
- [add] Add `cmdk` dependency for the command palette component
- [fix] Reset the leaderboards table page counter whenever the active board changes so switching boards does not land on a stale page offset
- [fix] Fix the leaderboards hero figures detaching during scrollbar drags or overlapping the nav under the mobile header

### @createrington/shared (1.14.0 → 1.15.0)
- [add] Add the `minecraft-stats.ts` module with shared stat formatting: category labels, units, readable item and value formatting, stat URL params, and mod-name extraction
- [add] Add `formatCompactMoney` for tight-space currency display that uses compact notation above $10,000 while preserving full precision for smaller amounts
- [refactor] Narrow the embed bot schema from `["main", "web"]` to `["main"]` now that the web bot has been merged into the main bot

## v1.62.2 (2026-09-23)

### @createrington/server (1.63.1 → 1.63.2)
- [change] Lower the daily reward from $50 to $20

## v1.62.1 (2026-09-23)

### @createrington/server (1.63.0 → 1.63.1)
- [fix] Fix ticket and waitlist buttons depending on the bot's emoji service to render; they now use standard Unicode emojis

## v1.62.0 (2026-09-23)

### @createrington/server (1.62.1 → 1.63.0)
- [add] Add a records leaderboard that ranks players by how many #1 Minecraft stats they hold, with record count, share and contested stat count
- [add] Show custom Discord emojis on ticket buttons, waitlist refresh and leaderboard refresh, with a unicode fallback when the emoji service is not ready
- [add] Add 10 application emojis: money, gamepad, bell, heart, pencil, flask, train, package, pickaxe and chart
- [change] Add a cache-busting version to bucket asset URLs, so Discord no longer shows stale leaderboard title banners
- [refactor] Let each leaderboard declare its own entry limit through a `limit` field on `LeaderboardConfig`

## v1.61.2 (2026-09-22)

### @createrington/client (0.2.76 → 0.2.77)
- [fix] Fix footer link columns collapsing to content width on wide layouts

## v1.61.1 (2026-09-22)

### @createrington/client (0.2.75 → 0.2.76)
- [add] Add a Skin API strip on the home page with buttons to the API key request form and the documentation
- [add] Add a "Developers" section to the site footer with an external link to the Skin API
- [remove] Remove the Announcements admin tool (maintenance announcement form, Discord embed sending, and its admin route)

### @createrington/server (1.62.0 → 1.62.1)
- [remove] Remove the announcements admin tRPC router and its `sendMaintenance` mutation endpoint

## v1.61.0 (2026-09-22)

### @createrington/server (1.61.0 → 1.62.0)
- [add] Add application emojis: icons are synced to Discord as application emojis on startup and offered to the embed builder through `admin.embeds.emojis`
- [add] Add the `render-emojis` and `sync-emojis` scripts, which render the emoji icons to PNG and upload them to the Discord application
- [change] Render all pose figures (welcome cards, role notifications, profile renders) in the cel style
- [refactor] Widen Content Security Policy `img-src` to include `cdn.discordapp.com` for rendering Discord emoji images in the client
- [chore] Bump `createrington-skin-api` to 2.14.0 and drop the hand-rolled `renderStyledSkin` helper, since the SDK now supports the `style` parameter natively

### @createrington/client (0.2.74 → 0.2.75)
- [add] Show custom Discord emojis (`<:name:id>` tokens) as images in the embed builder's button and embed previews
- [add] Add emoji autocomplete to the embed builder, opened by typing `:` in text fields and emoji inputs
- [add] Warn in the send modal when a payload uses bot-only application emojis but the web bot is selected, since Discord would reject them on buttons
- [chore] Bump `createrington-skin-api` to 2.14.0

## v1.60.0 (2026-09-21)

### @createrington/server (1.60.1 → 1.61.0)
- [add] Add a "Cel" render style option to the `/skin` slash command, letting players render their skin in a cel-shaded art style alongside the default renderer
- [add] Add a `renderStyledSkin` helper that calls the skin-api render endpoint with a `style` parameter the SDK does not have yet
- [fix] Fix styled skin render failures surfacing raw fetch errors instead of typed `SkinApiError` instances

## v1.59.1 (2026-09-21)

### @createrington/server (1.60.0 → 1.60.1)
- [fix] Fix `/top` autocomplete suggesting items from all stat categories instead of only the selected one, and rank exact and prefix matches first
- [fix] Fix malformed stat values (non-numeric entries, non-object categories like `DataVersion`) crashing the item search; they are now skipped
- [security] Stop Puppeteer's extra HTTP headers, including the render secret, from leaking to third-party hosts; they are now sent on same-origin requests only

## v1.59.0 (2026-09-20)

### @createrington/server (1.59.2 → 1.60.0)
- [add] Add "The Unrivaled" top role for the player who holds #1 in the most contested Minecraft stats, checked daily; a tie keeps the current holder
- [add] Add a `/records` Discord command that shows a podium of the top record holders, with a text embed when Puppeteer is unavailable
- [add] Add a `/force-update roles` owner command that recalculates any or all competitive top-1 roles and reports the outcome per role
- [add] Add modpack update notifications: new changelogs ping the Update role once, and the notification selection panel has a "Modpack Updates" toggle
- [add] Add a `getRecordLeaderboard` query that ranks players by how many stats they lead, counting only stats with at least two holders
- [fix] Fix the workshop summary counting shipped and approved mods, not only pending ones, in its leading suggestions and pending count
- [fix] Fix Puppeteer screenshots waiting out the full timeout when a render page cannot produce content; they now fail immediately
- [refactor] Extract a shared `renderScreenshot` helper for the `/activity`, `/compare`, `/profile` and `/top` slash commands
- [refactor] Type render screenshot params per page so each slash command's query string is validated at compile time

### @createrington/client (0.2.73 → 0.2.74)
- [add] Add `/render/records` page showing a podium card for the stat record leaderboard, reusing the new shared `PodiumCard` component
- [fix] Fix render pages opened directly in a browser (without the Puppeteer secret) hanging on a loading screen instead of showing the 404 page
- [fix] Fix the workshop card showing "No suggestions yet" when all suggestions have been reviewed; it now says "Every suggestion has been reviewed"

## v1.58.2 (2026-09-18)

### @createrington/server (1.59.1 → 1.59.2)
- [fix] Fix the health endpoint always reporting "degraded"; only initializing and failed services now affect the status
- [fix] Fix the health endpoint reporting "unknown" as the deployed version; the deploy workflows now set `APP_VERSION` for the build and the runtime
- [fix] Fix donation records being deleted along with a removed player; donation history now survives player deletion

## v1.58.1 (2026-09-18)

### @createrington/server (1.59.0 → 1.59.1)
- [fix] Fix the ticket welcome embed crashing for unregistered Discord users; it now shows "(Not registered)" instead of a Minecraft username

## v1.58.0 (2026-09-17)

### @createrington/server (1.58.1 → 1.59.0)
- [add] Rebuild hall of fame rank-up announcements as Discord Components V2, with the player's skin in a role-specific pose and the role's own color as accent
- [add] Add a `squarePoseThumbnail` utility that squares a skin-api pose render so Discord's thumbnail crop keeps the full figure
- [add] Add `RoleManager.colorOf()` to read a Discord role's own color from the guild cache
- [fix] Fix prompt responses outliving the player who wrote them; they are now deleted on admin delete, permanent ban and inactivity removal
- [fix] Fix audit entries on departed-member deletion recording the admin's Discord username instead of their Minecraft username
- [fix] Fix the departed-member deletion embed showing a plain Discord tag in "Deleted By"; it now shows a Discord mention with the admin's Minecraft username
- [fix] Fix workshop ban and unban audit entries recording the admin's Discord username instead of their Minecraft username
- [fix] Fix the server-age notification configs overriding the per-role config of non-server-age roles in `getNotificationConfig`
- [change] Replace the role notification config fields `emoji`, `isMilestone` and `customMessage` with one `pose` field per role; the randomized congratulatory messages are gone
- [remove] Remove legacy `RoleAssignmentEmbedPresets` (the embed-based rank-up announcement builder), fully replaced by `HallOfFameComponentPresets`

### @createrington/shared (1.13.0 → 1.14.0)
- [add] Allow `attachment://` URLs in Components V2 media and thumbnail schemas for server-side presets; client-side payloads that use them are rejected
- [add] Add a `findAttachmentRef()` utility that returns the first `attachment://` URL in a component tree

### @createrington/client (0.2.72 → 0.2.73)
- [add] Rebuild the admin tools page as a searchable card grid with category tabs and up to four pinned tools in a quick-access bar
- [add] Show the publish timestamp on gallery tiles as a relative date alongside the author label
- [fix] Fix the embed builder keeping the active preset attached after an import from the assistant or clipboard; the import is now a fresh unsaved draft
- [fix] Fix applied assistant action cards being a dead end by adding a re-apply button and surfacing a toast when a highlight target is not found on the page
- [fix] Suppress the "draft restored" toast when an assistant embed/components insert is pending, so the user sees only the insert confirmation
- [fix] Fix the embed builder accepting `attachment://` URLs that it cannot send; they are now rejected with a clear error before saving
- [change] Show the search shortcut (Ctrl+K / Cmd+K) with the modifier key of the user's platform

## v1.57.1 (2026-09-16)

### @createrington/server (1.58.0 → 1.58.1)
- [fix] Fix a race where the audit entry of an admin balance grant, deduct or set could record stale before and after values
- [fix] Log an admin balance set as its own transaction type `ADMIN_SET` instead of `ADMIN_GRANT`
- [fix] Fix off-by-one day bugs in playtime, activity charts and render grids; `date` columns now return `YYYY-MM-DD` strings
- [fix] Fix `$eq: null` generating `column = NULL` (always false in SQL) instead of the correct `IS NULL`
- [fix] Fix `updateAll` and `deleteAll` running against the full table when all filter values are `undefined`; both now throw
- [fix] Fix `QueryBuilder.count()` fetching all rows and counting in JS; it now issues a real `COUNT(*)` query via an injected counter function
- [fix] Fix unknown filter operators being silently ignored; they now throw at query time
- [fix] Fix the generator marking identity and generated-always columns as required in the `Create` type; they are now omitted and stripped from create and update payloads
- [fix] Fix the admin players `minecraftUuid` filter being case-sensitive
- [fix] Fix ILIKE search patterns in admin logs, inactivity exemptions/warnings, and Minecraft stats not escaping special characters in the needle
- [fix] Fix constraint errors all surfacing as the base `ConstraintViolationError`; each now has a typed subclass such as `UniqueViolationError` and `ForeignKeyViolationError`
- [refactor] Extract shared tRPC helpers (`paginateQuery`, `findOrThrow`, `assertPatchNotEmpty`, `sortDirection`, `ilikeContains`) and use them across the routers
- [refactor] Rewrite the internal presence controller to use `PlaytimeService` instead of its own session management
- [refactor] Drop the generated `ApiData` types from the DB generator; consumers use entity types directly or infer from tRPC output types

### @createrington/client (0.2.71 → 0.2.72)
- [fix] Fix activity charts and render grids showing days shifted by one in non-UTC timezones

## v1.57.0 (2026-09-15)

### @createrington/server (1.57.0 → 1.58.0)
- [add] Add a paginated player list endpoint to the sandbox consumer router, returning the Minecraft UUID and username of every registered player, banned ones included
- [fix] Fix queries with a field list being typed as the full entity; `find`, `get`, `findAll`, `getAll`, `selectFields` and `select()` now return `Pick<Entity, K>`
- [chore] Add vitest typecheck configuration and `test:types` script for compile-time type assertion tests

## v1.56.0 (2026-09-15)

### @createrington/server (1.56.0 → 1.57.0)
- [add] Add a screenshot gallery that collects image attachments from a Discord submissions channel for admin review
- [add] Let admins approve a gallery submission, which pays an in-game currency reward under a rolling weekly cap and posts an announcement, or reject it with a note
- [add] Let authors withdraw a gallery submission by deleting their Discord message
- [add] Add `/vote` slash command that replies with a personalized vote link button for the player's Minecraft username, requiring registration
- [add] Add `/map` slash command that replies with a link button to the live server map
- [add] Add admin inactivity exemptions: exempt a player from inactivity cleanup with a reason and an audit trail
- [add] Add the `player_inactivity_exemption` table
- [add] Prune inactivity warnings older than a configurable retention window on each cleanup run
- [add] Add `gallery_submission` and `gallery_submission_credit` tables with status/review indexes for the screenshot gallery
- [add] Add sticky messages that keep the bot's notice embeds at the bottom of Discord channels, stored in the new `discord_sticky_message` table
- [add] Add `ObjectStorageService` wrapping S3-compatible storage for gallery variant uploads
- [add] Add gallery social card renderer (`render-og-gallery`) compositing a wall of player screenshots with posed figures
- [add] Add a `playTimeTicks` field to the presence and heartbeat mod endpoints, so the Minecraft mod can report the vanilla `play_time` stat
- [change] Credit playtime from the vanilla `play_time` stat the mod reports instead of wall-clock time, so time the stat is frozen for (e.g. AFK) earns nothing
- [change] Restore playtime sessions from the database after a restart, and close sessions that stop being confirmed
- [change] Announce gallery approvals using Discord Components V2 (media gallery, text, link button) instead of a legacy embed with a remove button
- [change] Reply to `/vote` with only the link button instead of an embed
- [fix] Fix a gallery approval being silently aborted when its Discord announcement failed to post
- [fix] Escape user captions in gallery announcements to prevent markdown injection
- [fix] Fix gallery approval race conditions with row-level locking and idempotent status transitions
- [fix] Fix `activeSeconds` bigint serialization in the admin player sessions list
- [fix] Fix fractional money amounts showing only one cent digit (e.g. "$3.5" instead of "$3.50")
- [refactor] Rename the `faq_welcome_message` table to `discord_sticky_message` and move sticky message handling out of `FaqService`

### @createrington/client (0.2.70 → 0.2.71)
- [add] Add public screenshot gallery page with a responsive masonry grid, lightbox viewer with author/caption/credits overlay, and sidebar navigation entry
- [add] Add an admin gallery page with a review queue, a submission grid filtered by status, approve and reject dialogs, and gallery settings
- [add] Add admin inactivity exemptions card with player search, add/remove modals, and integration into the inactivity management tools page
- [change] Remove hover zoom effect from gallery tiles
- [change] Drop the icon from the admin gallery page title
- [change] Reword gallery approve dialog to use future tense

### @createrington/shared (1.12.1 → 1.13.0)
- [add] Add gallery submission types, status constants, image content type allowlist, and caption validation utility
- [add] Add shared `formatMoney` function with consistent whole/fractional formatting, consumed by both server and client

## v1.55.0 (2026-09-12)

### @createrington/server (1.55.1 → 1.56.0)
- [add] Add `GET /api/modpacks/:project/version/:version.json`, which tells whether an installed pack version is behind the newest recorded release, for in-game update notices
- [fix] Fix a numerically newer or non-comparable installed version (dev builds, pre-releases, unknown versions) being reported as outdated

## v1.54.1 (2026-09-11)

### @createrington/server (1.55.0 → 1.55.1)
- [chore] Bump createrington-skin-api from 2.11.0 to 2.12.0

### @createrington/client (0.2.69 → 0.2.70)
- [chore] Bump createrington-skin-api from 2.11.0 to 2.12.0

## v1.54.0 (2026-09-10)

### @createrington/server (1.54.0 → 1.55.0)
- [add] Add `GET /:curseforgeProjectId/changelog` under `/api/modpacks/`, returning the in-game modpack changelog as FancyMenu-flavored Markdown, compared against an optional installed version
- [add] Add `GET /:curseforgeProjectId/changelog/rows/:fileId/:projectId.png` under `/api/modpacks/`, serving a changelog entry row as a transparent PNG in the Minecraft font
- [add] Add a changelog Markdown renderer: the latest release, then the outdated installed release, trimmed to stay within FancyMenu's 16K character limit
- [add] Add a changelog row image renderer that draws each mod entry as a 752x72 transparent PNG with the project icon, name and version detail
- [add] Add a dedicated rate limiter for the modpacks endpoints (3000 req/15min per IP) and exclude them from the global rate limiter and the request logger
- [chore] Bump createrington-skin-api from 2.10.0 to 2.11.0

### @createrington/client (0.2.68 → 0.2.69)
- [chore] Bump createrington-skin-api from 2.10.0 to 2.11.0

## v1.53.0 (2026-09-10)

### @createrington/server (1.53.3 → 1.54.0)
- [add] Add a public `GET /api/servers/status` endpoint with the online state, maintenance flag and player counts of every Minecraft server, optionally filtered with `?server=<slug>`
- [add] Add unit tests for the servers controller
- [chore] Register the servers module in the API docs generator so `generate-api-docs` includes the new endpoint

## v1.52.4 (2026-09-09)

### @createrington/client (0.2.67 → 0.2.68)
- [add] Add three levels to the skin runner (Overworld, Nether, The End), each with its own scenery and joined by animated portal transitions
- [add] Add obstacles for each skin runner level, such as oak trees in the overworld, lava pits and blazes in the nether, and endermen and void gaps in the end
- [add] Add pit-type obstacles (lava and void) that kill the player by falling rather than collision, with per-pit death animations and colored particle effects
- [fix] Accept W/Up/Space for jump and S/Down/Shift for slide, and show all accepted keys in the controls legend on the 404 and maintenance pages
- [fix] Fix the portal sprite so it is included in the build hash and works correctly in production

## v1.52.3 (2026-09-09)

### @createrington/client (0.2.66 → 0.2.67)
- [add] Add a skin runner endless game to the 404 and maintenance pages, where the player's Minecraft skin jumps and slides past obstacles and the best score is kept
- [change] Redesign the 404 page with the skin runner above the error card and a controls legend for keyboard or touch
- [add] Add a standalone maintenance page built as a single-file HTML bundle via a dedicated Vite config, replacing the previous static maintenance page
- [chore] Bump createrington-skin-api from 2.9.0 to 2.10.0

### @createrington/server (1.53.2 → 1.53.3)
- [chore] Bump createrington-skin-api from 2.9.0 to 2.10.0

## v1.52.2 (2026-09-09)

### @createrington/server (1.53.1 → 1.53.2)
- [fix] Fix a lottery race that silently stranded a player who joined while the round was starting; such joins now get a retryable 409
- [fix] Fix a lottery race where a late join's balance deduction could commit after the round was already being resolved; the pot now only contains committed entries
- [chore] Bump multer 2.2.0 to 2.3.0, sanitize-html 2.17.6 to 2.17.7, and vitest/ui 4.1.0 to 4.1.11 to resolve pnpm audit findings

### @createrington/client (0.2.65 → 0.2.66)
- [fix] Add a "Cookies & Local Storage" section to the privacy policy and list Cloudflare among the third-party services
- [fix] Update the privacy policy token expiry from 7 days to 30 days and replace "salted hashes" with "hashes" to match the current auth implementation
- [chore] Remove unused Google Fonts preconnect links and font-src CSP directive from index.html

### @createrington/shared (1.12.0 → 1.12.1)
- [refactor] Add a `format.ts` module with `formatDate`, `parseDateOnly`, `formatPlaytime` and `formatCompactDuration`, shared by the server and the client

## v1.52.1 (2026-09-07)

### @createrington/server (1.53.0 → 1.53.1)
- [fix] Fix gaps in join numbers when members rejoin; `recordJoin` no longer consumes a sequence value for existing members
- [add] Add integration tests for `recordJoin` covering sequential numbering, idempotent re-recording, and sequence gap prevention

## v1.52.0 (2026-09-03)

### @createrington/server (1.52.0 → 1.53.0)
- [add] Add a global 60-minute cooldown between lottery starts; a start during the cooldown is rejected with a 409, the `LOTTERY_COOLDOWN` code and the time the next round may begin
- [fix] Restore the lottery start cooldown from the balance ledger on service initialization so a server restart does not reopen the window early
- [add] Reply to `/lottery` during the cooldown with a relative Discord timestamp of the next start instead of the generic error
- [chore] Bump createrington-api to 1.11.3

## v1.51.0 (2026-09-03)

### @createrington/server (1.51.0 → 1.52.0)
- [add] Mirror the "The Sleepless" (top playtime) and "Capitalist" (top balance) Discord roles into FTB Ranks on the Rails 'n Sails server during the daily role check
- [fix] Fix in-game rank ordering: a rank is granted only after the Discord role is assigned, and a failed revoke keeps the Discord role so the next daily pass retries

### @createrington/client (0.2.64 → 0.2.65)
- [remove] Remove the "New" badge from the Workshop sidebar nav item and simplify badge type to accept only numeric values

## v1.50.0 (2026-09-01)

### @createrington/server (1.50.0 → 1.51.0)
- [add] Let admins pause automatic structure pack rotations with an `enabled` flag; pausing refunds open boosts and blocks new ones, and manual rotation still works
- [add] Let admins add client resource packs to a mods workshop alongside mods
- [fix] Validate a mod-supplied `serverId` against the configured servers and reject one that does not match the originating IP
- [fix] Stop per-player tokens from calling the server-level heartbeat endpoint, and require the token's player to match the reported UUID on presence updates
- [change] Require a verified server IP before resolving a server, and check an explicit `serverId` against the server config before accepting it
- [chore] Bump browserslist (and transitive caniuse-lite, electron-to-chromium, node-releases) to resolve pnpm audit findings
- [chore] Bump createrington-api to 1.11.2

### @createrington/client (0.2.63 → 0.2.64)
- [add] Show "Paused" on the structure pack portal overlay, hero countdown and active pack card, and disable boost purchases, while rotations are off
- [add] Add a project type switcher to the admin Add Projects dialog for adding resource packs to a mods workshop, with kind badges in the leaderboard and the mod detail dialog
- [change] Use server slugs instead of numeric IDs in chat and server detail URLs; old ID links redirect, and `/chat` opens the lowest-ID server

### @createrington/shared (1.11.0 → 1.12.0)
- [add] Add `serverSlug` field to `ServerStatus` and `ServerStatusUpdatePayload` socket payloads, enabling slug-based URL routing on the client
- [add] Add `WORKSHOP_ADMIN_EXTRA_CLASSES` constant and `curseforgeClassLabelPlural` helper for admin resource pack additions

## v1.49.0 (2026-08-31)

### @createrington/server (1.49.0 → 1.50.0)
- [remove] Remove crypto screenshot frame from the OG card, replacing it with a blue-map frame showcasing the Bluemap page
- [chore] Update screenshots used in OG card generation (online-players, web-chat replaced with higher-resolution captures)

### @createrington/client (0.2.62 → 0.2.63)
- [chore] Regenerate OG card image with updated screenshot frames

## v1.48.0 (2026-08-31)

### @createrington/server (1.48.0 → 1.49.0)
- [add] Allow the sandbox to attach markdown notes (up to 10k chars) to a publish report via `recordPublish`, shown under "Additional notes" in the Discord announcement
- [add] Keep the stored publish notes when a report is resent without notes, and clear them when it sends an empty string
- [chore] Bump `@createrington/api-types` to 0.10.0
- [chore] Fail the dev deploy when the built api-types differ from the published tarball without a version bump

## v1.47.0 (2026-08-30)

### @createrington/server (1.47.1 → 1.48.0)
- [add] Add idempotency keys to the currency deposit and withdraw endpoints, so a replayed request returns the stored response instead of crediting or debiting twice
- [add] Reject a replayed currency request whose body differs from the original with 409, and keep idempotency keys for 24 hours
- [add] Add `player_balance_idempotency` table for deduplication of mod currency requests, with automatic retention cleanup
- [add] Add `listEvents` admin procedure for a paginated workshop activity timeline with search by mod name or player and event-type filtering
- [fix] Fix concurrent debits on one balance being able to lose an update; a debit and its ledger write now commit together
- [fix] Fix structure pack boost purchases leaving the player charged when the boost record cannot be saved
- [fix] Fix balance transfer ledger entries being written outside the transfer transaction, so a mid-transfer failure no longer leaves orphaned log rows
- [fix] Refuse `setModRequired` on mods belonging to archived workshops
- [refactor] Change `BalanceRepository.add`/`deduct` to take one `BalanceMutationOptions` object instead of positional `metadata` and `txOverride` params
- [chore] Bump createrington-api to 1.11.1 and add `idempotencyKey` field to deposit/withdraw API specs
- [chore] Fix CI mod API publish gate to check Maven for the current version instead of relying on PR diff detection

### @createrington/client (0.2.61 → 0.2.62)
- [add] Add activity tab to the admin workshop detail page: paginated, searchable timeline of suggestion, review, and pack events with type filtering
- [add] Add Ctrl+I keyboard shortcut to summon and dismiss the admin chat
- [change] Redesign the expanded and mobile layouts of the admin chat as a glass-morphism modal that locks page scrolling behind it
- [change] Remove the reveal eye icon from the Sensitive component; click-to-reveal still works

### @createrington/shared (1.10.2 → 1.11.0)
- [add] Add `WORKSHOP_MOD_EVENT_TYPE_LABELS` map for human-readable event type names in the workshop activity timeline

## v1.46.1 (2026-08-29)

### @createrington/server (1.47.0 → 1.47.1)
- [refactor] Run Discord OAuth through the main bot's application instead of a separate OAuth app; `DISCORD_MAIN_BOT_CLIENT_SECRET` replaces `DISCORD_OAUTH_CLIENT_SECRET`
- [refactor] Replace `DISCORD_OAUTH_REDIRECT_URI_DEV` and `DISCORD_OAUTH_REDIRECT_URI_PROD` with one `DISCORD_OAUTH_REDIRECT_URI`, rejected in production when it names a dev or local hostname

## v1.46.0 (2026-08-29)

### @createrington/server (1.46.0 → 1.47.0)
- [add] Add a resolve action for dropped-from-pack workshop issues: it removes the member and rules out its suggestion, also in sibling workshops sharing the same pack
- [add] Add `liveOnly` option to `getPackMods` so callers can exclude members dropped by the latest publish at the query level instead of post-filtering
- [fix] Fix pack mod counts and the public pack page including mods that the latest release dropped
- [fix] Fix repeated reconciles overwriting the original drop date of members that were already dropped
- [fix] Fix a rejection with no reason leaving the old status tag in place on the Discord forum; the managed tag is now removed

### @createrington/client (0.2.60 → 0.2.61)
- [add] Add a "Remove from Pack" action to dropped-from-pack issues in the workshop admin Issues tab, with a confirm dialog that explains the consequences

## v1.45.0 (2026-08-29)

### @createrington/server (1.45.2 → 1.46.0)
- [add] Add the `playtime_archive` table, so hours from retired seasons whose per-player rows were cleared still count toward the homepage showcase
- [fix] Fix `getTotalHoursBreakdown` undercounting the grand total by several hours; it now stays consistent with `getTotalHours`
- [refactor] Add an `archivedHours` field to `PlaytimeHoursBreakdown` and rename the summary-level interface to `ServerHoursBreakdown`

### @createrington/client (0.2.59 → 0.2.60)
- [change] Show total playtime across all seasons on the homepage hours tile instead of only the current server's

## v1.44.2 (2026-08-28)

### @createrington/server (1.45.1 → 1.45.2)
- [remove] Remove the crypto trading system: all 12 `crypto_*` tables and 8 enums, its tRPC routers and services, and the `/crypto` Discord slash command with its embed presets
- [remove] Remove the achievement system: the `player_achievement` table, its service and tRPC router, and the total-earned balance query
- [remove] Remove crypto and achievement service registrations from the DI container and bootstrap sequence
- [remove] Remove crypto websocket room subscriptions and the crypto chart OG render script
- [change] Rename "Cogs & Steam" to "Rails 'n Sails" across the server, including the env vars, SFTP/RCON settings, leaderboard, role and playtime config
- [change] Remove the "Cogs and Steam" Discord role and its server-selection entry, and rescrape the Discord entities for the new Rails 'n Sails category
- [fix] Require the `RAILS_N_SAILS_SERVER_IP` env var in production to prevent the dev fallback `0.0.0.0` from leaking into the live environment
- [chore] Log modpack manifest fetch failures in the CurseForge service instead of silently swallowing them

### @createrington/client (0.2.58 → 0.2.59)
- [remove] Remove all crypto pages and components: market, token detail, portfolio, trade history, leaderboard, articles, the admin crypto panel and the sidebar navigation
- [remove] Remove the achievements page and its route
- [change] Rebrand the season from "Cogs & Steam" to "Rails 'n Sails": new season logo, modpack screenshot and homepage copy ("100+ mods" becomes "200+ mods")
- [change] Replace five featured mods with Create Aeronautics, Create Railways Navigator, Create Deco, Naturalist, and Upgrade Aquatic
- [change] Change the economy section copy from "Trade, invest, and manage" to "Earn, spend, and manage" to reflect the crypto removal
- [chore] Update privacy policy and terms of service to remove references to crypto trading and achievements
- [chore] Remove the Remotion marketing video package (all scenes, components, scripts, and config)

### @createrington/shared (1.10.1 → 1.10.2)
- [remove] Remove the crypto socket events (`UPDATE_CRYPTO_PRICES`, `UPDATE_CRYPTO_ORDER`, `CRYPTO_MARKET_EVENT`, `CRYPTO_NEWS`), the `CRYPTO_MARKET` subscription type and their payload interfaces

## v1.44.1 (2026-08-27)

### @createrington/server (1.45.0 → 1.45.1)
- [change] Run maintenance mode through the Maintenance Mode mod over RCON instead of renaming the whitelist file; the mod's own state now decides whether players are gated
- [add] Add the `MaintenanceModeClient` RCON wrapper, which sends typed `/maintenance` subcommands and validates every reply
- [add] Add the `server_maintenance_setting` table for per-server MOTD and kick-message overrides and the `server_maintenance_allowed_player` table for the allow list
- [add] Add maintenance settings tRPC endpoints: `maintenanceSettings`, `updateMaintenanceSettings`, `addMaintenanceAllowedPlayer`, `removeMaintenanceAllowedPlayer`, `pushMaintenanceSettings`
- [add] Reconcile maintenance windows with the mod's state every five minutes, when a server comes online and after every change, applying pending windows and completing ones ended externally
- [add] Add an `untilRestart` toggle that tells the mod to turn maintenance off at the next server stop
- [add] Add an `applied_at` column to `server_maintenance_schedule` and allow at most one open maintenance window per server
- [fix] Make the maintenance reconcile skip servers already being reconciled, continue past allow-list sync failures and close never-applied windows when the server is unreachable
- [change] Allow whitelist resync during maintenance, now that the mod handles access control independently of the whitelist file
- [remove] Remove `renameFile` from file-ops, no longer needed now that maintenance does not swap whitelist files
- [refactor] Run state-changing maintenance operations one at a time per server, so concurrent admin clicks and timer activations cannot interleave

### @createrington/client (0.2.57 → 0.2.58)
- [add] Add a maintenance settings dialog for the server-list MOTD and kick message, with live Minecraft-formatted previews, preset reset and a searchable allow list
- [add] Add the `MinecraftText` component and `parseMinecraftText` utility, which render Minecraft `&`/`§` formatting codes as styled text
- [change] Show a "Pending" state on the maintenance toggle when the server is unreachable, an "until restart" detail, and a gear button that opens the new settings dialog

### @createrington/shared (1.10.0 → 1.10.1)
- [refactor] Make `ScheduledMaintenance.estimatedMinutes` nullable to support instant windows that have no estimated duration

## v1.44.0 (2026-08-26)

### @createrington/server (1.44.1 → 1.45.0)
- [add] Add the owner `/role-panel` slash command, which posts toggle buttons for up to 10 self-assignable roles and can update an existing panel by message ID
- [add] Block self-assignment of managed roles, @everyone, roles that grant permissions beyond @everyone and roles above the bot's highest role
- [fix] Fix `RoleManager.assign()` not forwarding the audit-log reason when assigning a single role

## v1.43.1 (2026-08-26)

### @createrington/server (1.44.0 → 1.44.1)
- [fix] Fix multi-part changelog posts repeating the full release header on every message; later parts now open with a full-width spacer image instead
- [fix] Remove "(continued)" suffix from group headings that spill across message boundaries, keeping headings clean and only showing the total count once

## v1.43.0 (2026-08-25)

### @createrington/server (1.43.0 → 1.44.0)
- [add] Open changelog announcements with a full-width banner instead of a text heading when the modpack has a title image URL
- [change] Restyle changelog posts: no emojis in group headings and the download button, and a blue container accent instead of gold
- [chore] Remove emoji from the Discord registration button

### @createrington/client (0.2.56 → 0.2.57)
- [add] Add title image URL field to modpack settings dialog with client-side URL validation

### @createrington/shared (1.9.0 → 1.10.0)
- [chore] Add 2048-character length limit to the shared HTTP URL schema

## v1.42.0 (2026-08-25)

### @createrington/server (1.42.0 → 1.43.0)
- [add] Post release changelogs to Discord automatically, each message saved as a linked embed preset that admins can edit and re-push from the builder
- [add] Add the `modpack_release_announcement` table, which tracks each message part of a changelog post so delivery can be retried safely
- [add] Add the `ModpackChangelogComponentPresets.release` renderer, which groups a release diff into added, updated and removed mods and splits long diffs across multiple messages
- [add] Add `modpack_changelog` feature flag gating changelog announcements independently of the workshop flag
- [add] Expose announcement status (parts sent, linked preset names) on `listReleases` so the admin UI can show post progress per release
- [remove] Remove manual changelog tRPC endpoints (`sendChangelog`, `searchMods`, `getModFiles`) and the legacy `modpackUpdate` embed preset, replaced by the automated flow
- [chore] Update Discord entity config with new channel and category entries (railsNSails changelog, mod suggestions 2/3/4, verification, uncategorized)

### @createrington/client (0.2.55 → 0.2.56)
- [add] Add announcement badge on the releases tab showing whether a changelog has been posted, with part progress for multi-message posts
- [add] Add `modpack_changelog` feature flag toggle to the workshop admin page alongside the existing workshop toggle
- [remove] Remove the manual modpack changelog form, replaced by automated server-side posting
- [change] Reduce the announcements page to maintenance only, now that changelogs are automated

### @createrington/shared (1.8.0 → 1.9.0)
- [add] Export `httpUrlSchema` from the embed API module for server-side URL validation in changelog rendering

## v1.41.0 (2026-08-25)

### @createrington/server (1.41.0 → 1.42.0)
- [add] Add the `setFile` sandbox endpoint, which lets the sandbox choose the CurseForge file a `next_update` mod ships in the next pack export
- [add] Add `file_chosen` boolean column to `workshop_mod` that marks an explicit file pick; unchosen mods fall back to the newest matching file at build time
- [add] Clear `fileChosen` automatically whenever a mod moves out of `next_update` (via review, rejection, or modpack reconcile)
- [add] Add `logModFile` audit entry for file choice and reset actions
- [chore] Bump `@createrington/api-types` to 0.9.0

## v1.40.0 (2026-08-23)

### @createrington/server (1.40.0 → 1.41.0)
- [add] Add the `modpack_publish` table and `recordPublish` sandbox endpoint, so the sandbox server can report a published release (client file and server pack)
- [add] Add `sandboxServiceProcedure` auth level gated on a shared `SANDBOX_SERVICE_TOKEN`, letting the sandbox server call without a user JWT
- [add] Refuse a modpack reconcile that reads only the client file when the pack ships a server pack, instead of dropping every server-side member
- [add] Upgrade a release recorded from the client file alone once the server pack is read alongside, without creating a duplicate release
- [add] Resolve the newest modpack release from both the CurseForge listing and sandbox publish reports, preferring whichever is newer and already served
- [add] Expose `shipsServerPack` flag on modpacks and `serverPackFileId` on releases to the sandbox workshops listing
- [refactor] Add a `force` option to `getModpackManifest` that bypasses the cache and waits out stale in-flight reads

### @createrington/client (0.2.54 → 0.2.55)
- [add] Add "Ships a server pack" toggle to the modpack settings dialog, letting admins see and override the auto-detected flag

## v1.39.0 (2026-08-22)

### @createrington/server (1.39.0 → 1.40.0)
- [add] Close workshop suggestion threads once a mod leaves review (approved, testing, next_update, in_pack, or rejected)
- [add] Re-close suggestion threads that replies reopened after review during the workshop thread healing pass
- [add] Reconcile modpack membership from both the client pack file and the server pack, tracking which side or sides each mod ships on
- [add] Promote CurseForge environment hints to `manifest` source when the published server pack confirms the side(s) a mod ships to
- [fix] Keep unflagged pack members as `unspecified` instead of deriving a side, so they continue surfacing for admin review
- [fix] Prevent CurseForge ingest from overwriting manifest-confirmed environment values with lower-trust author hints

### @createrington/client (0.2.53 → 0.2.54)
- [fix] Show manifest-confirmed mods with their own source label ("From CurseForge, confirmed by the published pack") instead of grouping them with author-assigned flags

### @createrington/shared (1.7.0 → 1.8.0)
- [add] Add `manifest` to the `MOD_ENVIRONMENT_SOURCES` enum, representing a CurseForge environment hint confirmed by the published pack's manifests

## v1.38.0 (2026-08-22)

### @createrington/server (1.38.1 → 1.39.0)
- [add] Add a `required` flag to modpack members and release mods that says whether a mod ships enabled or disabled in the pack
- [add] Detect disabled mods while parsing a manifest (every entry of the project carries `required: false`) and carry the flag through reconcile, seed and release diffs
- [add] Add the `setRequired` sandbox endpoint, which lets the sandbox choose whether a next_update mod ships enabled or disabled in the next pack export
- [fix] Treat a required-flag-only change (same file, different enabled state) as a release diff entry so flag flips appear in the release changelog

### @createrington/client (0.2.52 → 0.2.53)
- [add] Show a "Disabled" badge on pack members, release mods, and workshop mod cells whose manifest `required` flag is false
- [add] Display flag-only changes in the releases tab as "Enabled"/"Disabled" transitions instead of repeating the unchanged file name

### @createrington/shared (1.6.1 → 1.7.0)
- [add] Add a `required` field (defaults to true) to the modpack manifest upload schema, so seed imports and sandbox exports carry the enabled/disabled flag

## v1.37.1 (2026-08-21)

### @createrington/server (1.38.0 → 1.38.1)
- [fix] Fix shaders, resource packs and data packs in a manifest being treated as regular mods; their CurseForge class is now exposed as `classId`
- [fix] Classify shaders and resource packs as client-side during CurseForge ingest based on their class, overriding conflicting file-level environment tags

### @createrington/client (0.2.51 → 0.2.52)
- [fix] Show the CurseForge class label (Shader, Resource pack, Data pack) on non-mod dependencies and pack members in the workshop admin detail tabs, and match it in the search filter

### @createrington/shared (1.6.0 → 1.6.1)
- [add] Add the `CURSEFORGE_CLASSES` constant, `CURSEFORGE_CLASS_LABELS` map and `curseforgeClassLabel()` helper as the single definition of CurseForge class IDs and their display names

## v1.37.0 (2026-08-21)

### @createrington/server (1.37.0 → 1.38.0)
- [add] Let the sandbox consumer list the workshop testing queue and current pack members, review mods in the testing stages and flag project environments, all audit-logged with their source
- [add] Block moving a mod into testing when a required dependency has been ruled out for the workshop
- [fix] Restore dependency edges when a mod is un-rejected, since the daily sweep skips closed workshops and would never bring them back on its own
- [fix] Expand dependency gap detection to surface rejected dependencies of mods still in approved or testing status, not just those already shipping in the pack
- [refactor] Compute waitlist `getStats` with a single aggregate query instead of nine separate count queries

### @createrington/client (0.2.50 → 0.2.51)
- [add] Disable the "Start Testing" action button when a mod has a ruled-out required dependency, showing "Dependencies ruled out" instead
- [fix] Refresh the mod list after a failed review, so stale rows that the server refused are brought up to date
- [fix] Update the issues tab to display all mods that require a gapped dependency instead of only one, joining their names with commas

### @createrington/shared (1.5.1 → 1.6.0)
- [add] Add the `DependencyCoverage` type and `hasRuledOutRequiredDependency` helper as the single definition of "blocked from testing" for server and client

## v1.36.0 (2026-08-20)

### @createrington/server (1.36.2 → 1.37.0)
- [change] Replace the email-driven apply pipeline with a Discord-first waitlist using queue statuses (queued, promoted, registered, expired); emails and invite codes are no longer collected
- [add] Add the waitlist service: queue joins, automatic promotion into free slots and expiry of registrations after 7 days
- [add] Add the `app_setting` table for changing the player limit and intake mode (auto or closed) at runtime, with environment-variable fallbacks
- [add] Add admin settings tRPC endpoints for the player limit and intake mode, audit-logged and followed by a promotion pass when capacity changes
- [add] Add verification channels for in-Discord registration, with a progress card showing step completion and a close button for cleanup
- [add] Add the waitlist Discord cards (waiting, promotion, queue confirmation), built with the Components V2 API
- [add] Expose workshops to the sandbox consumer router with list and get endpoints that include each workshop's modpack and latest release
- [fix] Fix the registration close card rendering as a blank card on Discord
- [fix] Fix waitlist signup stats counting a member who expired and rejoined twice; they now count first-time signups only
- [fix] Guard verification-channel buttons against clicks from other members by checking the channel's assigned Discord ID before processing
- [fix] Expire departed members quietly during auto-promotion instead of logging a noisy error, and handle failed progress embed edits gracefully
- [change] Replace the 24-hour waitlist orphan sweep with an hourly maintenance cycle that expires stale promotions and promotes queued members
- [chore] Sync the `claude_readonly` grants from the deploy workflows after every migration, on both dev and prod
- [chore] Bump @createrington/api-types from 0.2.0 to 0.3.0 for the sandbox workshops contract

### @createrington/client (0.2.49 → 0.2.50)
- [change] Replace the Apply to Join web form with step-by-step instructions for joining through Discord, worded differently for open mode and waitlist mode
- [add] Add an intake settings card to the admin waitlists page for the player limit and intake mode (auto/closed), showing current capacity, reserved slots and open/waitlist status
- [change] Rework the admin waitlists table for the new queue statuses: no email or verified columns, a Promote modal instead of Invite, and search by Discord username or ID
- [change] Rename the admin dashboard waitlist cards to Queue, Promoted, Registered and In-Game, and merge the old accepted and auto_accepted counts into one Promoted metric
- [change] Update the privacy policy for Discord-only data collection: no email, only Discord ID, username and queue timestamps are stored

### @createrington/shared (1.5.0 → 1.5.1)
- [remove] Remove the waitlist form schemas (waitlistCreateInputSchema, buildWaitlistFormSchema, email/Discord validation), now that intake runs through Discord

## v1.35.4 (2026-08-19)

### @createrington/server (1.36.1 → 1.36.2)
- [remove] Remove the Nomads server integration: its RCON whitelist sync, env config, Discord role, channel and category entries, and server-selection menu entry
- [fix] Fix typos in the server-selection error reply ("wrog" and "yur" corrected to "wrong" and "your")

## v1.35.3 (2026-08-17)

### @createrington/client (0.2.48 → 0.2.49)
- [add] Add the Sensitive component, which hides on-screen IPs and emails behind decoy text until they are clicked
- [add] Add a loading prop to Button that shows a centered spinner and disables the button while a mutation is pending
- [add] Add ConfirmDialog component that wraps AlertDialog with built-in pending state, auto-close on success, and locked dismissal during async operations
- [add] Add Spinner UI primitive wrapping Lucide Loader2 with consistent spin animation and accessibility attributes
- [add] Add AdminPageTitle component for responsive admin page headers that wrap action buttons below the heading on narrow viewports instead of squeezing them
- [refactor] Move all admin confirmation dialogs onto the shared ConfirmDialog
- [refactor] Move admin mutation buttons onto Button's new loading prop
- [chore] Add xs (440px) Tailwind breakpoint for narrow-screen admin layouts

### @createrington/server (1.36.0 → 1.36.1)
- [chore] Bump createrington-skin-api from 2.8.0 to 2.9.0, updating the widest-pose headroom measurement for the new mojavatar pose

## v1.35.2 (2026-08-16)

### @createrington/server (1.35.0 → 1.36.0)
- [add] Add CurseForge website URL to workshop attention items so the Issues tab can link each mod directly to its CurseForge page

### @createrington/client (0.2.47 → 0.2.48)
- [add] Link mod names in the workshop Issues tab to their CurseForge page, showing an external-link icon and opening in a new tab when a URL is available

## v1.35.1 (2026-08-16)

### @createrington/client (0.2.46 → 0.2.47)
- [fix] Fix the workshop tab strip scrolling the entire page when switching tabs

## v1.35.0 (2026-08-16)

### @createrington/server (1.34.0 → 1.35.0)
- [add] Classify CurseForge projects as client-side, server-side or both, stored in new `environment` and `environment_source` columns on `curseforge_project`
- [add] Derive environment hints from CurseForge file tags during project ingest and refresh, stored as low-trust `cf_flag` values that never overwrite manual admin flags
- [add] Add `setProjectEnvironment` admin tRPC mutation for manually flagging which side a mod runs on, with audit logging
- [add] Gate testing-to-next_update approval on a classified environment, requiring admins to flag client/server before a mod can ship
- [add] Add `environment_unspecified` and `duplicate_manifest_entry` attention items, so admins see unclassified mods and repeated manifest entries
- [fix] Deduplicate repeated CurseForge project entries during manifest seed instead of failing the import, reporting the duplicates in the seed result
- [remove] Remove `missing_dependency` attention item type, skipping unresolved dependency gaps that have no workshop suggestion

### @createrington/client (0.2.45 → 0.2.46)
- [add] Add an environment badge with a dropdown editor to the testing, next-update, in-pack and all-mods tabs, showing client, server or both
- [add] Show environment_unspecified and duplicate_manifest_entry issues in the Issues tab with direct links to the affected mod or CurseForge project
- [add] Keep resolved environment issues visible as "fixed" until the admin leaves the tab, so recently classified mods stay in view during a review session

### @createrington/shared (1.4.0 → 1.5.0)
- [add] Add `MOD_ENVIRONMENTS`, `MOD_ENVIRONMENT_SOURCES`, and `MOD_ENVIRONMENT_LABELS` constants and types for the client/server environment classification
- [fix] Allow duplicate project entries in `modpackManifestUploadSchema`, since CurseForge exports repeat a project that ships more than one file

## v1.34.0 (2026-08-16)

### @createrington/server (1.33.0 → 1.34.0)
- [add] Add an admin endpoint to delete a player prompt together with all its responses and its Discord announcement message, with audit logging
- [add] Render all skins at the skin-api maximum resolution (1366x2048) in the /skin command, render routes, welcome card and OG card scripts
- [change] Draw welcome card poses from the SDK's `randomPose()` catalogue instead of a hardcoded subset
- [fix] Fix jagged figure edges on the welcome card and OG cards
- [fix] Request mc-heads body renders at their 600px ceiling instead of the unsized 180px default, so fallback images are no longer blurry when upscaled
- [refactor] Cache OG card figures in one shared `assets/figures/` directory keyed by username and pose, instead of a directory per card
- [refactor] Speed up `computeBBox` from 156ms to 5ms on a typical figure
- [chore] Bump createrington-skin-api from 2.7.0 to 2.8.0

### @createrington/client (0.2.44 → 0.2.45)
- [add] Add a delete prompt confirmation to the prompts list and the prompt detail page, showing the entry count and a warning when the prompt is active
- [fix] Request mc-heads body renders at the 600px maximum instead of the unsized default, matching the server-side fix for blurry fallback skins
- [fix] Stop pixelating skin renders on the profile, compare and top pages, since the higher-resolution source no longer needs it

## v1.33.0 (2026-08-16)

### @createrington/server (1.32.0 → 1.33.0)
- [add] Add single and multi entry modes to player prompts: one editable answer per player, or multiple entries with an optional per-player cap and cooldown
- [add] Show Discord prompt cards as Components V2 messages with a banner image, a description of the entry rules and button labels that fit the entry mode
- [add] Allow editing a workshop slug after creation, refusing a slug that is already in use
- [fix] Refuse all review actions on mods live in the published pack (status `in_pack`), since rejecting one left the pack contradicting its manifest
- [fix] Ship workshop suggestions on reconcile from any active status (pending, approved, testing, next_update), not only from next_update
- [fix] Stop a prompt modal left open past the cooldown window from bypassing the entry cooldown

### @createrington/client (0.2.43 → 0.2.44)
- [add] Add loading skeletons to the DataTable component, with per-column skeleton renderers and as many rows as the page is expected to hold
- [add] Show loading skeletons and the shared Paginator on all admin tables
- [add] Add an entry mode picker (single/multi) with max-entries and cooldown fields to the create-prompt modal
- [add] Show the mode badge and per-responder entry counts on the prompt list and detail pages
- [add] Add slug editing field to the workshop settings dialog with client-side validation and automatic URL navigation on successful rename
- [fix] Hide the review action buttons for in-pack mods instead of showing them disabled

### @createrington/shared (1.3.0 → 1.4.0)
- [add] Add player prompt entry mode constants and bounds (entry modes, min/max entries, max cooldown) shared by the server and the admin UI
- [fix] Remove the reject action from the `in_pack` review targets so mods live in the published pack have no review transitions available

## v1.32.0 (2026-08-15)

### @createrington/server (1.31.0 → 1.32.0)
- [add] Add workshop suggestion bans, per workshop or global and temporary or permanent, stored in the new `workshop_ban` table
- [add] Add admin endpoints for managing a user's suggestion bans and a user-facing `mySuggestBan` query for checking a ban before suggesting
- [add] Enforce suggestion bans in the Discord `/suggest` command: banned users get a notice and banned workshops are left out of the workshop picker
- [add] Add admin endpoints for deleting archived workshops (with their suggestions, votes, polls and history) and unused modpacks (with members and releases)
- [add] Add scripts that render the 1200x630 social sharing (OG) cards for structure packs and workshops
- [add] Generate a copy of `index.html` per route at build time with that route's `og:*` and `twitter:*` meta tags, from the card images under `assets/og/`

### @createrington/client (0.2.42 → 0.2.43)
- [add] Ask for confirmation before workshop admin review actions (approve, start testing, send back, rule out), with a "confirm mod name" checkbox for destructive ones
- [add] Add a modpack management card to the workshop admin panel that lists all modpacks and lets admins create them, edit their settings and delete unused ones
- [add] Add a workshop bans section to the player detail admin tab for viewing, issuing and lifting suggestion bans, per workshop or global
- [add] Add archived workshop deletion button on the workshop list (restricted to archived status) with a confirmation dialog warning about permanent data loss
- [add] Surface active suggestion bans on the workshop suggest page, showing scope, duration, and reason instead of the mod search form
- [add] Add OG card images for the structure packs and workshop pages
- [change] Split the workshop admin tabs into two levels: groups (Mods, Dependencies, Issues, Releases) on top and the mod stages below, with stage counts as pills
- [fix] Restore mouse-wheel horizontal scrolling on the workshop admin tabs
- [fix] Drop workshop name from suggestion history rows to prevent text overflow on narrow viewports
- [fix] Show only the version number in pack publish state labels for cleaner presentation
- [fix] Improve stage pill label and count badge contrast for better readability

## v1.31.0 (2026-08-15)

### @createrington/server (1.30.3 → 1.31.0)
- [add] Add the modpack workshop system: members suggest CurseForge mods and upvote favorites within a per-user budget, and admins curate them through a staged review
- [add] Add per-workshop Discord forum threads, dependency auto-detection and rejection reason tags to the workshop review
- [add] Add modpack release tracking: each published CurseForge modpack file is recorded, so two releases can be compared for mods added, updated or removed
- [add] Add modpack manifest seeding: admins can upload a CurseForge manifest.json to bulk-import unpublished pack members, with a confirmation before re-seeding
- [add] Add feature flags that can be toggled at runtime (cached for 10 seconds), used as a kill switch for the workshop feature
- [add] Add the `/suggest` Discord slash command for suggesting a mod to an open workshop with a CurseForge link and pitch text
- [add] Send a personalized welcome card after registration completes, showing the player's skin on one of seven random backgrounds
- [add] Add admin tRPC routers for feature flags, modpacks and workshops, with 34 new endpoints
- [add] Add user tRPC router for workshops with feature-gated endpoints for browsing, suggesting, upvoting, and viewing pack contents
- [add] Refresh workshop mods every 24 hours: CurseForge data, dependencies, Discord threads and pack state, auto-promoting required dependencies
- [add] Add CurseForge project ingest module for batch upserting project snapshots with INT4 overflow protection on download counts
- [add] Add mod-url parser for extracting and validating CurseForge mod page URLs from user input
- [add] Add database error translation utility that surfaces unique-violation pg errors as typed ConstraintViolationError with the original error code
- [add] Add a JSONB column serialization utility that stringifies array values on write, so the pg driver does not misinterpret them
- [add] Add workshop mod timeline events: an append-only audit log recording every status transition, upvote, and reconcile action per mod
- [add] Add integration tests for the workshop and modpack services, dependency resolution, query serialization, database error translation and mod-url parsing
- [fix] Accept null author avatar URLs in CurseForge API responses instead of failing validation
- [fix] Move welcome card generation from guild-member-add to post-registration so the card reflects the player's actual skin and member number
- [refactor] Replace the post-build path-rewriting script with tsc-alias `resolveFullPaths`, removing ~120 lines of custom build tooling
- [refactor] Run dev type watchers via concurrently so tsc-alias works correctly on Windows
- [chore] Switch canvas runtime from node-canvas to @napi-rs/canvas (Rust-based, no native build step)
- [chore] Bump puppeteer-core from v24 to v25 to drop the vulnerable extract-zip transitive dependency
- [chore] Add sanitize-html for processing user-generated workshop content

### @createrington/client (0.2.41 → 0.2.42)
- [add] Add the workshop pages: players browse open workshops, see a leaderboard of suggested mods, suggest mods through CurseForge search and explore the modpack contents
- [add] Add admin workshop management pages with a tabbed detail view (all mods, in-pack members, issues, dependencies, releases, staging) and create and settings dialogs
- [add] Add a generic DataTable component with row actions, sortable headers, expandable rows, row click navigation and keyboard accessibility, for use on all admin pages
- [add] Add CellText and CellDate primitives for consistent table cell rendering with automatic truncation, hover tooltips, and copy-to-clipboard
- [add] Add CardState components (loading, error, empty) and a FilterBar component with keyboard shortcut for consistent admin page patterns
- [add] Add workshop URL-synced filters, debounced search, view mode persistence (list/grid), and lazy pagination hooks
- [add] Add mod detail dialog with full CurseForge project info, author, categories, social links, and deep-linked URL history entries
- [add] Add animated leaderboard reordering on upvote using @formkit/auto-animate with cubic-bezier transitions
- [change] Rename "Packs" to "Dimensions" in user-facing sidebar navigation and page copy
- [change] Pin the admin page header while pages scroll and collapse it to a back link on small screens
- [fix] Keep carousel navigation buttons above slides on iOS by adding z-10
- [fix] Keep the mobile sidebar sheet in its expanded presentation instead of collapsing
- [fix] Prevent tooltips from blocking pointer events on underlying elements
- [fix] Pluralize paginator labels ending in consonant-y correctly
- [remove] Remove the useCopyToClipboard hook, replaced by built-in copy in CellText
- [refactor] Rebuild all admin tables onto the shared DataTable component
- [chore] Migrate from react-router-dom v7 to react-router v8 and remove the audit ignore for the RSC-mode CSRF advisory
- [chore] Bump React from 19.2.4 to 19.2.7 and add @formkit/auto-animate for vote animations

### @createrington/shared (1.2.1 → 1.3.0)
- [add] Add workshop domain types, status enums, review action labels, reject reason labels, status transition table, and the modpack manifest upload Zod schema
- [chore] Add nanoid and js-yaml security overrides in workspace config

## v1.30.3 (2026-08-04)

### @createrington/server (1.30.2 → 1.30.3)
- [remove] Remove the unused trpc-ui dev panel: the `/panel` route and the `trpc-ui` dev dependency
- [chore] Bump audit overrides for undici, brace-expansion, postcss, ip-address and tar to clear pnpm audit advisories, and ignore the react-router RSC-mode CSRF advisory
- [chore] Bump createrington-skin-api from ^2.1.0 to ^2.7.0

### @createrington/client (0.2.40 → 0.2.41)
- [chore] Bump createrington-skin-api from ^2.1.0 to ^2.7.0

## v1.30.2 (2026-07-19)

### @createrington/server (1.30.1 → 1.30.2)
- [security] Stop exposing Discord ID and logout coordinates through public player queries
- [security] Remove position, health and IP address from server status player info as a guard against future leaks (they were never populated)
- [security] Deliver crypto order fills and price alerts over per-user websocket rooms, so players can no longer observe other players' order events
- [security] Bind OAuth state parameter to the initiating browser via an httpOnly cookie, preventing cross-browser CSRF replay on the OAuth callback
- [security] Restrict ticket delete and reopen Discord buttons to staff-only, preventing non-staff ticket creators from deleting or reopening tickets
- [security] Restrict registration close button to channels in the verification category, preventing misuse in unrelated channels
- [security] Add global rate limit (60/min per IP) to public player lookup endpoints and a global invite cap to waitlist open-mode signups
- [fix] Close a crypto trade cooldown race by starting the cooldown when the request arrives; a failed trade still does not lock the player out
- [fix] Return uniform "not found" from order cancel when the order belongs to a different player, preventing order-existence enumeration
- [fix] Run the ticket cleanup of an account deletion inside the deletion transaction, so both succeed or fail together
- [fix] Reject a partial composite key in the Q system with an explicit error instead of silently matching multiple rows
- [chore] Drop duplicate indexes on the player, player_balance, player_session, ticket, reward_claim, crypto_holding and waitlist_entry tables and add a filtered index on crypto_transaction.order_id
- [chore] Migrate to pnpm 11 and Node.js 22 in CI

### @createrington/client (0.2.39 → 0.2.40)
- [chore] Internal cleanup, no behavior change

### @createrington/shared (1.2.0 → 1.2.1)
- [add] Add per-user websocket room type and typed CryptoPriceAlertPayload for private crypto event delivery

## v1.30.1 (2026-06-30)

### @createrington/server (1.30.0 → 1.30.1)
- [fix] Fix concurrent fill, cancel and expire of a crypto order double-spending reserved balances or tokens
- [fix] Fix sell-side double-spend on triggered orders: a fill is now rejected when holdings are insufficient
- [fix] Fix rejected crypto orders leaving the balance deducted; supply and price are now validated before the balance is reserved
- [fix] Fix market sell allowing tokens reserved by pending sell orders to be sold again by subtracting reserved amounts from the available-to-sell total
- [fix] Fix inconsistent decimal precision in formatted currency values
- [fix] Fix the indeterminate order of balance history rows for transactions written in the same tick
- [fix] Make admin `bulkAdjust` follow the same code path as single balance adjustments
- [fix] Fix admin `bulkAdjust` reporting "Unknown" as the player username on failure rows
- [fix] Fix admin `bulkAdjust` accepting zero as a valid amount by adding an explicit zero-amount guard in the tRPC route
- [fix] Fix the trade cooldown starting after a failed trade; it now starts only once the trade commits
- [refactor] Move `isAdminDb` to `db/utils/admin.ts` to break a circular import in `db/utils`
- [chore] Add CI integration test job definition (currently commented out) with a Postgres service container for running DB-backed tests
- [chore] Clear pnpm audit advisories via dependency overrides (`undici` ^6.27.0, `dompurify` ^3.4.11) and direct bumps (`multer` ^2.2.0)

### @createrington/client (0.2.38 → 0.2.39)
- [fix] Fix the admin chat widget overlapping page content on mobile; the chat panel is now full-screen on small viewports
- [fix] Fix admin chat expand/collapse button showing on mobile where the panel is already full-screen by hiding it below the `sm` breakpoint
- [fix] Fix inactivity management page header overflowing on mobile by stacking the title and action buttons vertically on small screens
- [fix] Fix iOS Safari auto-zooming on form input focus by enforcing a 16px minimum font size on inputs, textareas, and selects for touch devices

## v1.30.0 (2026-06-05)

### @createrington/server (1.29.0 → 1.30.0)
- [add] Add an in-code Components V2 builder for Discord's component-based messages, enforcing Discord's 40-component and 4000-character aggregate limits
- [add] Add reusable Components V2 presets: success, error, info, loading and plain, plus maintenance announcements and feature spotlights
- [add] Show leaderboards as Components V2 messages with player head thumbnails, a title banner, subtitle lines and a refresh button, replacing the flat-text embed
- [add] Rank the net worth leaderboard by in-game balance plus crypto holding value instead of crypto only, and show the breakdown in a subtitle
- [add] Add `discord_embed_preset_kind` enum and `kind` column to `discord_embed_preset`, allowing presets to store either classic embeds or Components V2 layouts
- [change] Change the embed admin tRPC routes (send, edit, presets, linked messages) to accept either a classic embed or Components V2 as `messagePayloadSchema`
- [remove] Remove legacy `LeaderboardEmbedPresets` classic embed preset, replaced by the Components V2 leaderboard renderer
- [refactor] Let the message service accept top-level Components V2 builders and forward the `IS_COMPONENTS_V2` flag on edit

### @createrington/client (0.2.37 → 0.2.38)
- [add] Add a Components V2 mode to the embed builder, with a toggle from classic embeds, a tree editor for the components and a live preview
- [add] Allow the admin chat to insert a Components V2 layout into the embed builder through the new `insert_components` action, with a compact preview card in the chat
- [fix] Forward `IS_COMPONENTS_V2` flag when editing V2 messages so Discord does not reject the top-level containers as invalid classic components
- [add] Add `numberToHex` utility for formatting Discord color integers as hex strings

### @createrington/shared (1.1.8 → 1.2.0)
- [add] Add Components V2 Zod schemas and TypeScript types, including the top-level `componentsDataSchema` and Discord's aggregate limits as constants
- [add] Add the `messagePayloadSchema` union (`embed` or `components`) and the `presetKindSchema` enum, so the server accepts either message format in one input
- [fix] Increase emoji field max length from 32 to 64 characters on embed link and action button schemas to accommodate longer Unicode emoji sequences

## v1.29.0 (2026-06-04)

### @createrington/server (1.28.0 → 1.29.0)
- [add] Add a script that generates the branded 1200x630 Open Graph link-preview card into the client's public assets
- [fix] Fix an uncaught exception when the error reply of a Discord slash command fails; both errors are now logged
- [chore] Bump vitest from ^4.0.16 to ^4.1.0 to resolve a dependency audit advisory

### @createrington/client (0.2.36 → 0.2.37)
- [add] Add full Open Graph and Twitter Card meta tags to index.html for the new og-card.png, replacing the logo-only og:image
- [chore] Bump react-router-dom from ^7.13.0 to ^7.16.0 to resolve audit advisories

### Repository
- [remove] Remove unused GitHub social preview banner image
- [chore] Add pnpm audit CI job that fails on high-severity advisories

## v1.28.0 (2026-06-03)

### @createrington/server (1.27.0 → 1.28.0)
- [add] Add Nomads server whitelist sync: registering a player adds them to the Nomads Minecraft server whitelist over RCON, and deleting a player removes them
- [add] Turn the Nomads whitelist sync off outside the real production deployment or when any RCON env var is missing
- [add] Log Nomads whitelist sync failures and post them to the admin notifications channel, without blocking the registration or deletion

## v1.27.0 (2026-06-02)

### @createrington/server (1.26.1 → 1.27.0)
- [add] Add unlinked member detection: `admin.inactivity.unlinked` lists verified Discord members with no matching player record and refreshes the list on demand
- [security] Rate limit the internal SSO code-exchange endpoint to 60 requests per minute per IP, as a brute-force backstop in case the shared secret leaks

### @createrington/client (0.2.35 → 0.2.36)
- [add] Add a "Members Missing from Database" card to the admin inactivity page, with search, pagination, an on-demand refresh and copyable member names and IDs
- [fix] Remove emoji badge prefix from translated waypoint links in chat, displaying clean coordinate links instead of dimension-colored emoji markers
- [fix] Switch CreatePromptModal cancel button from ghost to outline variant for better visual distinction

## v1.26.1 (2026-05-31)

### @createrington/server (1.26.0 → 1.26.1)
- [fix] Hide owner status from the scope list on the SSO consent screen; the flag is still part of the SSO payload

### @createrington/client (0.2.34 → 0.2.35)
- [fix] Remove owner status label from the SSO consent card and fix horizontal centering by adding full-width styling to the card container

## v1.26.0 (2026-05-31)

### @createrington/server (1.25.1 → 1.26.0)
- [add] Add an SSO consent screen for cross-subdomain login: logged-in users approve an SSO request directly instead of going through a full Discord OAuth round-trip
- [add] Add `GET /api/auth/sso/consent` (requesting app name and shared data categories) and `POST /api/auth/sso/authorize` (completes or denies the flow with the active session)
- [change] Raise the SSO state lifetime from 5 to 15 minutes, to leave room for the login-then-consent round-trip of logged-out users

### @createrington/client (0.2.33 → 0.2.34)
- [add] Add the `/authorize` SSO consent page, showing the requesting app name, its origin and the categories of account data shared, with approve and deny buttons
- [fix] Fix the post-login redirect losing query parameters, so deep links like `/authorize?state=...` survive the Discord login round-trip

## v1.25.1 (2026-05-31)

### @createrington/server (1.25.0 → 1.25.1)
- [fix] Fix web sessions not being revoked when issuing a temporary ban, allowing banned players to continue accessing the site until their JWT expired naturally
- [fix] Fix the FAQ list count ignoring the enabled status and search text filters
- [refactor] Split six oversized admin tRPC routers (crypto, embeds, structure packs, servers, parties, inactivity) into focused sub-files
- [refactor] Read the dev client origin from the new `DEV_CLIENT_ORIGIN` env variable instead of the hardcoded `http://localhost:3000`
- [chore] Bump `createrington-skin-api` to ^2.1.0 and adopt the library's `randomPose()` export, replacing the locally inlined helper

### @createrington/client (0.2.32 → 0.2.33)
- [fix] Fix the flashlight overlay being removed twice
- [change] Show a generic "Copied to clipboard" toast on all admin pages instead of context-specific messages
- [refactor] Use the shared `Paginator` component in four admin table tabs (TicketsTab, TransactionsTab, SessionsTab, RotationHistory)
- [refactor] Move waitlist form validation schema from `ApplyToJoin.tsx` to `@createrington/shared/api`, enabling server-side reuse
- [chore] Bump `createrington-skin-api` to ^2.1.0 and replace local `pickRandomPose()` with the library's `randomPose()` export
- [chore] Add bundle-size analysis via `rollup-plugin-visualizer` behind an `ANALYZE=1` flag, with chunk size warning limit set to 600 kB

### @createrington/shared (1.1.7 → 1.1.8)
- [refactor] Add the waitlist form validation schemas (`buildWaitlistFormSchema`, `waitlistCreateInputSchema`), moved here from the client for server-side reuse

## v1.25.0 (2026-05-29)

### @createrington/server (1.24.0 → 1.25.0)
- [add] Let skin-api complete Discord OAuth with a single-use code (60s TTL) instead of shared cookies, for the origins in `SSO_CODE_EXCHANGE_ORIGINS`
- [add] Add the `/api/internal/sso-exchange` endpoint, where skin-api redeems the code for the player identity, authenticated with the `X-Internal-Secret` header
- [add] Route all six player deletion paths through one `PlayerDeletionService` that deletes the player, writes the audit log row and removes them from the whitelist over RCON
- [add] Add the `admin.servers.resyncWhitelist` mutation, which regenerates a server's whitelist.json from non-banned registered players and reloads it via RCON
- [change] Switch admin chat Opus opt-up model from 4.7 to 4.8
- [chore] Remove unused `uuid` dependency

### @createrington/client (0.2.31 → 0.2.32)
- [add] Add a Management tab to the admin server detail page, with an action that regenerates the server whitelist from the database after confirmation
- [change] Align the online players panel header with the chat header (matching border, padding and min-height)
- [change] Switch admin chat Opus opt-up model from 4.7 to 4.8
- [chore] Remove unused `@trpc/client` and `motion` dependencies

### @createrington/shared (1.1.6 → 1.1.7)
- [remove] Remove the dead exported types `MessageErrorResponse` and `DateToString` and the entire `api/utils.ts` module (Serialize, Deserialize, ApiContract, etc.)

### Root
- [add] Add a local NeoForge 1.21.1 Minecraft server for development in `docker/mc/`, with npm scripts such as `mc:start`, `mc:console` and `mc:down` to manage it
- [refactor] Consolidate `db/` and new `mc/` compose directories under `docker/`: all database Docker scripts now reference `docker/db/` instead of `db/`
- [chore] Add CONTRIBUTING guide with license and contribution terms section
- [chore] Add post-release script for merging main back into dev

## v1.24.0 (2026-05-27)

### @createrington/server (1.23.2 → 1.24.0)
- [add] Add a pose option to the `/skin` slash command: users pick a skin-api pose through autocomplete and get the rendered PNG attached to the reply
- [change] Move the "Thanks for your patience!" text in the maintenance-ended announcement embed from the description body to the footer

### @createrington/client (0.2.30 → 0.2.31)
- [fix] Fix the content shift when server data loads in the server-status sidebar widget, which now shows a skeleton instead of a spinner

## v1.23.2 (2026-05-27)

### @createrington/server (1.23.1 → 1.23.2)
- [security] Verify mod-facing endpoints against a dedicated `MOD_JWT_SECRET` env variable, so a compromised Minecraft host can no longer forge web session JWTs
- [security] Refuse to start when `MOD_JWT_SECRET` and the web access token secret match

### Root
- [chore] Add social preview banner for repository metadata

## v1.23.1 (2026-05-27)

### @createrington/server (1.23.0 → 1.23.1)
- [chore] Replace the internal `@createrington/skin-api-client` SDK with the public `createrington-skin-api` v1.0.0

### @createrington/client (0.2.29 → 0.2.30)
- [chore] Replace the `@createrington/skin-api-client` SDK with the public `createrington-skin-api` v1.0.0

## v1.23.0 (2026-05-27)

### @createrington/server (1.22.0 → 1.23.0)
- [add] Add the `/api/render/skin` endpoint, which serves skin renders as PNG with 24-hour caching and redirects to mc-heads.net when skin-api fails
- [fix] Fix the server stats voice channels taking the member count from the Discord guild cache; it now counts linked Minecraft accounts in the database
- [change] Move the health check from `/health` to `/api/health`
- [change] Expand the health check to cover the database, the Discord bot, the WebSocket service and the playtime manager, with a healthy/degraded/down status and a 503 when down
- [chore] Bump `@createrington/skin-api-client` to ^0.2.1 and remove the starlightskins CSP host
- [chore] Add `render-profile-poses` dev script for screenshotting `/profile` with every skin pose via Puppeteer

### @createrington/client (0.2.28 → 0.2.29)
- [refactor] Extract a shared `AdminActionModal` dialog shell and use it in all seven player action modals
- [refactor] Switch skin rendering from the external starlightskins service to the local `/api/render/skin` endpoint
- [chore] Enable `verbatimModuleSyntax` in `tsconfig.app.json`
- [chore] Bump `@createrington/skin-api-client` to ^0.2.1 and `zod` to ^4.4.3

### @createrington/shared (1.1.5 → 1.1.6)
- [refactor] Export `./api`, `./auth`, `./db` and `./socket` from the package root alongside `./types`
- [chore] Add `zod` as a direct production dependency
- [chore] Enable `isolatedModules` in tsconfig

### Root
- [chore] Pin `qs >=6.15.2` via pnpm override to resolve audit vulnerability
- [chore] Declare `zod` as an optional peer dependency of `@hookform/resolvers` via `packageExtensions`

## v1.22.0 (2026-05-25)

### @createrington/server (1.21.0 → 1.22.0)
- [add] Add request logging for REST and tRPC calls to a dedicated `http` log file, with outcome, duration and the user's Discord ID when available
- [fix] Fix member cleanup aborting the whole batch when one player row was already deleted
- [chore] Bump @createrington/logger from ^0.1.2 to ^0.2.0

### @createrington/client (0.2.27 → 0.2.28)
- [add] Allow copying the Minecraft username, UUID and Discord ID in the ghosts table with a click, confirmed by a toast
- [fix] Fix model chip tooltip overlapping the chat input by placing it on the bottom side
- [fix] Unify canMutate tooltip copy on the inactivity admin page to "Only available on the production deployment"
- [refactor] Load the admin chat code only for admins, reducing the initial bundle for regular visitors

## v1.21.0 (2026-05-24)

### @createrington/server (1.20.0 → 1.21.0)
- [add] Add a Discord embed in the admin notifications channel when a ghost member is removed, with the player, the time and the admin who did it

## v1.20.0 (2026-05-24)

### @createrington/server (1.19.2 → 1.20.0)
- [add] Add a ghost member admin tool that finds registered players who have left the Discord guild, refreshed on demand by an admin
- [add] Add the `admin.inactivity.ghosts` tRPC router (`capabilities`, `list`, `refresh`, `verify`, `remove`), with destructive actions limited to production
- [change] Return `ConflictError` and `NotFoundError` from the ghost service as proper tRPC error codes instead of internal errors

### @createrington/client (0.2.26 → 0.2.27)
- [add] Add a "Members Missing from Discord" card to the admin inactivity page, with search, pagination, refresh, and removal that re-verifies Discord membership first

## v1.19.2 (2026-05-24)

### @createrington/server (1.19.1 → 1.19.2)
- [fix] Fix member cleanup possibly deleting the wrong player
- [fix] Return a 401 with `code: "UNVERIFIED"` when an unverified user tries to log in, so the client can tell "not registered" from other auth failures
- [add] Add `TooManyRequestsError` (429) to the error hierarchy and propagate an optional `code` field through `AppError` and the JSON error response
- [change] Return accurate status codes for crypto trade errors instead of a 400 for every failure
- [refactor] Move all inline `new TRPCError()` calls to the `trpcError` helper, and add `preconditionFailed`, `tooManyRequests` and `rethrowTrpc()` helpers

### @createrington/client (0.2.25 → 0.2.26)
- [fix] Show a toast for login failures instead of failing silently; unverified users get an "Apply to join" button that opens the application page
- [fix] Style toast action buttons with the primary gold color to match the site palette
- [fix] Shorten token combobox search placeholder from "Search tokens..." to "Search"

### Root
- [fix] Fix `db:shell` script container name from `createrington-db` to `createrington_db` to match the actual Docker container

## v1.19.1 (2026-05-22)

### @createrington/client (0.2.24 → 0.2.25)
- [add] Add a Minecraft-style button with a pixelated typeface, depth shadow and press animation, replacing the flat buttons site-wide
- [add] Add a searchable token dropdown with keyboard navigation to price alerts, replacing the free-text symbol input
- [fix] Fix the demote dialog shifting its layout while the preview loads
- [fix] Align admin chat send button vertically with the message input field
- [fix] Use the shared breadcrumb header in the embed builder topbar, with matching height and background color, and remove the unused mobile presets sidebar

### @createrington/server (1.19.0 → 1.19.1)
- [fix] Fix the mod currency rate limiter keeping separate buckets for the same client over IPv4 and IPv6

### Root
- [chore] Add a shared CI setup action that caches the pnpm store and retries `pnpm install` up to 3 times, fixing flaky CI runs
- [chore] Bump brace-expansion to 5.0.6 and ws to 8.20.1 via dependency overrides to resolve pnpm audit vulnerabilities

## v1.19.0 (2026-05-21)

### @createrington/server (1.18.4 → 1.19.0)
- [add] Add a sandbox consumer router at `/trpc/consumers/sandbox` with `players.resolve`, which resolves Minecraft UUIDs to player names and online status in batches
- [add] Export `SandboxRouter` type from `@createrington/server/trpc/sandbox` so external consumers can import the typed tRPC client

### @createrington/api-types (0.1.1 → 0.2.0)
- [add] Export `SandboxRouter` type alongside `PanelRouter`, giving the sandbox panel a semver-stable typed contract for its tRPC client

### @createrington/shared (1.1.4 → 1.1.5)
- [chore] Enable `noUncheckedIndexedAccess` in tsconfig to catch unsafe indexed-access patterns at compile time

## v1.18.6 (2026-05-18)

### @createrington/server (1.18.3 → 1.18.4)
- [fix] Keep the unsuffixed cookie names `crt_access` and `crt_refresh` on production so external SSO consumers keep working; only the dev deployment gets the `_dev` suffix

## v1.18.5 (2026-05-18)

### @createrington/server (1.18.2 → 1.18.3)
- [fix] Fix blank skins and missing fonts in slash command renders by waiting for fonts and images (up to 10s) before the screenshot
- [fix] Send the puppeteer render secret in the `x-render-secret` header instead of the URL, so it no longer appears in browser history, access logs or the DOM
- [fix] Fix render pages being blocked from loading Minecraft skin images by adding `starlightskins.lunareclipse.studio` and `mc-heads.net` to the CSP `img-src`

### @createrington/client (0.2.23 → 0.2.24)
- [fix] Fix CORS failures on some skin APIs by removing `crossOrigin="anonymous"` from the render page skin images
- [fix] Stop render pages reading or sending the puppeteer secret as a query parameter; the server now sends it in a header

## v1.18.4 (2026-05-18)

### @createrington/client (0.2.22 → 0.2.23)
- [fix] Poll the BlueMap iframe hash every 400ms, because BlueMap changes it without firing a hashchange event

## v1.18.3 (2026-05-18)

### @createrington/client (0.2.21 → 0.2.22)
- [add] Add shareable map links: moving in the embedded BlueMap updates the address bar, and opening a shared URL restores the exact map position
- [fix] Detach BlueMap hashchange listener on iframe reload and component unmount to prevent leaked event handlers and stale parent-URL writes

## v1.18.2 (2026-05-18)

### @createrington/server (1.18.1 → 1.18.2)
- [security] Harden BaseQueries against arbitrary column injection by validating identifier fields and column names, and make `raw()` protected
- [security] Restrict `/api/render/*` to loopback callers and reject requests with an `X-Forwarded-For` header, preventing PII exfiltration even if the Puppeteer secret leaks
- [security] Require a timestamped HMAC signature on `/api/auth/dev-set-refresh` to block CSRF pin attacks
- [security] Require trusted origin on `/api/auth/logout-all` to prevent cross-origin session revocation via CSRF
- [security] Cap mod-side money amounts at 1 trillion and withdraw counts at 1M, and require finite positive values
- [security] Rate-limit the mod deposit, withdraw and pay routes to 30 requests per minute per player UUID
- [security] Cap admin balance adjustments at +/-1B, bulk adjustments at 100 players (down from 1000), and crypto buy, sell and order amounts at 1B
- [security] Validate admin player inputs: length limits on search filters, and the Minecraft username and Discord snowflake formats on player updates
- [security] Rate-limit `admin.ai.assist` (30/hr), `admin.embeds.send` (60/hr) and `public.waitlists.create` (5/hr per IP)
- [fix] Re-check admin status against the database instead of trusting the JWT alone, so a demotion takes effect within 30s
- [fix] Fix a race that could lose a balance update when adds, deducts, sets or transfers ran at the same time
- [fix] Fix concurrent requests claiming the daily reward twice; the second request now gets a friendly "already claimed" response
- [fix] Enforce a single active session per (uuid, server) in the database with a unique index
- [fix] Add 30s statement and query timeouts and a 60s idle-in-transaction timeout, so runaway queries and abandoned transactions cannot exhaust the pool or hold locks
- [fix] Deduct the lottery entry fee and add the participant atomically, preventing phantom participants when the deduct succeeds but the insert fails
- [fix] Add a `_dev` or `_prod` suffix to the refresh and access cookie names when `COOKIE_DOMAIN` is set, stopping cookie collisions between deployments on a shared parent domain
- [fix] Close the remaining open-redirect variants in the dev-set-refresh redirect; an unsafe target now falls back to `/`
- [fix] Reject web messages that exceed 2000 characters after the sender prefix
- [fix] Fix donations being credited twice when Stripe retries a webhook
- [refactor] Read the Puppeteer base URL from `config.puppeteer.baseUrl`, defaulting to `localhost:3000` in dev and `127.0.0.1:{PORT}` in prod
- [chore] Restrict the CSP `ws:` directive to dev only, and remove the unused `JWTService.decode()` and `requireOwnerOrAdmin` middleware

### @createrington/client (0.2.20 → 0.2.21)
- [add] Add `@` and `#` autocomplete to embed builder text fields: a keyboard-navigable dropdown of matching Discord roles or channels
- [fix] Block sending or saving an embed whose fields have an empty name or value, with an error toast naming the field numbers

### @createrington/shared (1.1.3 → 1.1.4)
- [fix] Limit `SendMessageBodySchema.content` (web message content) to 2000 characters

## v1.18.1 (2026-05-16)

### @createrington/server (1.18.0 → 1.18.1)
- [fix] Fix crypto trades crashing at runtime on an import that Node ESM could not resolve

## v1.18.0 (2026-05-16)

### @createrington/server (1.17.3 → 1.18.0)
- [add] Add crypto settings that can be changed at runtime: validated per-key overrides stored in the `crypto_setting` table, with the compiled defaults as fallback
- [add] Add the `admin.crypto.settings` tRPC router to list, update and reset every runtime crypto setting, with audit logging; changing an interval restarts the affected ticker
- [add] Add `cryptoUserProcedure`, which blocks buy, sell and place-order calls while the crypto master toggle is off; reads still work
- [add] Add public `crypto.status` endpoint returning the current master toggle state for client-side gating
- [add] Add a `mint-session` dev script to test as any registered player, through a DevTools snippet or the dev-only auto-login URL `/api/auth/dev-set-refresh`
- [fix] Fix logout logging "Unknown" instead of the username when the request has no Bearer token
- [security] Reject `return_to` paths in `devSetRefresh` whose second character is a slash or backslash, closing an open redirect through `/\evil.com`

### @createrington/client (0.2.19 → 0.2.20)
- [add] Add a "Settings" tab to the admin crypto page with grouped controls for every runtime setting, per-setting reset and reset-all with confirmation
- [add] Show non-admin users a disabled screen while the crypto master toggle is off, lifted automatically once the market is turned back on
- [fix] Fix dialog content disappearing during the close animation
- [add] Add reusable `LabeledSwitch` component combining a Switch and Label in a bordered container

## v1.17.3 (2026-05-16)

### @createrington/server (1.17.2 → 1.17.3)
- [chore] Internal cleanup, no behavior change

### @createrington/client (0.2.18 → 0.2.19)
- [chore] Internal cleanup, no behavior change

### @createrington/shared (1.1.2 → 1.1.3)
- [chore] Internal cleanup, no behavior change

## v1.17.2 (2026-05-11)

### @createrington/server (1.17.1 → 1.17.2)
- [fix] Fix the production deploy fetching secrets and migrating against a non-existent Infisical environment (`production` instead of `prod`)

## v1.17.1 (2026-05-11)

### @createrington/server (1.17.0 → 1.17.1)
- [chore] Move the dev and prod deploy secrets from dotenv files on the host to Infisical, which also syncs the runtime `.env` on each deploy
- [chore] Add `DEPLOY_DB_HOST` and `DEPLOY_DB_PORT` so the CI migration step can reach the database from the CI network
- [chore] Add CI concurrency groups per PR to cancel superseded workflow runs, reducing wasted runner time on rapid pushes
- [chore] Run `pnpm dev` through `infisical run --env=dev`, so developers no longer need a local `.env` file for server secrets

## v1.17.0 (2026-05-09)

### @createrington/server (1.16.1 → 1.17.0)
- [change] Move the rotating Discord status to the main bot and show live data (top crypto gainer and loser, today's top grinder) instead of hardcoded strings
- [add] Truncate bot statuses at 120 characters with an ellipsis to stay under Discord's 128-character custom-status cap
- [change] Show a static "createrington.com" presence on the web bot in production instead of the rotating statuses
- [remove] Remove unused StatusCategory enum, addStatus, filterCategory, resetStatuses, and getStats methods from the rotating status service

## v1.16.1 (2026-05-09)

### @createrington/server (1.16.0 → 1.16.1)
- [chore] Bump axios from v1.15.0 to v1.15.2 and add pnpm dependency overrides for postcss and ip-address to resolve audit vulnerabilities

## v1.16.0 (2026-05-06)

### @createrington/server (1.15.0 → 1.16.0)
- [add] Add the `admin.ai.assist` tRPC mutation for the embed builder: admins can rewrite, shorten, punch up, grammar-fix or translate embed copy to English
- [fix] Return the new category's `id` and `name` from embed category creation, so the client can update without refetching

### @createrington/client (0.2.17 → 0.2.18)
- [change] Redesign the embed builder with a two-panel layout, a cleaner category and preset sidebar, and a "Save as new" modal
- [add] Add drag-and-drop field reordering in the embed builder via @dnd-kit, with sortable grip handles and keyboard sensor support
- [add] Add an AI assist button to embed builder text fields that rewrites, shortens, fixes grammar, makes punchier or translates the field content
- [add] Add click-to-focus from embed preview to form fields - clicking a section in the live preview scrolls and highlights the corresponding form input
- [change] Change InsertMenu from a popover with multi-page navigation to a dialog with mentions and timestamp tabs
- [refactor] Fix React rules-of-hooks violations in the embed builder hook and avoid redundant serialization in its dirty check

## v1.15.0 (2026-05-05)

### @createrington/server (1.14.1 → 1.15.0)
- [add] Add `/ticket add` subcommand to grant a user or OPAC party access to a ticket channel, with autocomplete party search and batched permission overwrites
- [fix] Fix the stats import failing on rows that reference non-existent players; those rows are now skipped
- [refactor] Use `EmbedColors.Error` instead of `EmbedColors.Moderation` for inactivity removal embeds
- [chore] Restrict deploy workflows to trigger only on PR merge events instead of all pushes

### @createrington/client (0.2.16 → 0.2.17)
- [change] Redesign the admin changelog page with categorized sections, collapsible package entries and version diffs
- [fix] Center version link in the nav-user dropdown so it aligns with other menu items
- [fix] Fix ModelChip layout shift by replacing the Select component with a Popover and adding disabled state styling

## v1.14.1 (2026-05-05)

### @createrington/server (1.14.0 → 1.14.1)
- [fix] Fix announcement embeds failing when a mod list exceeds Discord's 1024-character field limit by splitting long lists into multiple continuation fields

## v1.14.0 (2026-05-05)

### @createrington/server (1.13.0 → 1.14.0)
- [add] Add the `/api/chunks/sync` mod endpoint, which stores full chunk snapshots (claimed, unclaimed, forceloaded) per dimension in the new `server_chunk` table
- [add] Add the `admin.parties` tRPC router for party lists, solo players, chunk data, KPI aggregates and dimension filters, replacing `admin.allies` and `admin.forceloads`
- [add] Add search by Discord ID and Minecraft UUID to the admin players list endpoint
- [add] Add the public `players.resolveUuid` tRPC procedure, which looks up the username for an unresolved UUID from the Mojang API and caches it
- [fix] Fix SSO logging users out almost immediately: the access cookie lifetime was set in seconds instead of milliseconds
- [fix] Fix chunk sync advisory lock overflow: the lock namespace hash was exceeding PostgreSQL's int4 range, causing lock acquisition failures
- [fix] Fix lottery start announcement: use `/join` command mention instead of plain text in the lottery start embed
- [fix] Fix parties admin aggregates ignoring dimension filter: KPI card queries now filter by the selected dimension
- [fix] Fix expired chunk attribution: chunks with expired claims are now attributed to their original owner in the admin parties view
- [change] Move donation management from the admin routes to the owner-only ones
- [refactor] Make non-critical service config (email, Stripe, etc.) optional when running locally

### @createrington/client (0.2.15 → 0.2.16)
- [add] Add a Parties admin page that replaces the Allies and Forceloads tools, with party and solo-player tabs, chunk details, KPI cards, and dimension, allied and opted-in filters
- [add] Add a party tab to the player detail page showing party membership, allied parties and chunk claims, linked from the parties admin page
- [add] Add sortable column headers: party tables, solo player tables, and chunk tables all support click-to-sort with visual indicators
- [add] Add split click areas on player blinds: left side navigates to player detail, right side expands/collapses the blind
- [add] Add sticky expanded row: when expanding a party row, it pins to the viewport so chunk details stay visible while scrolling
- [add] Add paginated chunk tables with server-side filtering: chunk parties section now supports pagination and search
- [add] Add admin chat model picker: admins can opt into Opus for deeper investigations via a model chip selector (moved from header to chat panel)
- [add] Add PlayerLabel UUID resolution: clicking an unresolved UUID in a PlayerLabel fetches the username from Mojang and updates inline
- [add] Add reusable Paginator component for consistent table pagination across admin pages
- [fix] Fix player search to recognize Discord IDs (17-20 digit strings) and route them appropriately
- [fix] Fix FE convention violations: file naming, component structure, and hook patterns aligned with project conventions
- [chore] Skip the server restart and migration in the deploy workflow on client-only production pushes

## v1.13.0 (2026-04-28)

### @createrington/server (1.12.0 → 1.13.0)
- [add] Add the `/api/allies/sync` mod endpoint, which stores opac-fakeplayer snapshots of the fake-player party, allied parties and qualified or pending players
- [add] Add `admin.allies.fakeParty`, `admin.allies.alliedParties`, `admin.allies.qualifiedPlayers` and `admin.allies.playerStatus` so the admin panel can read the synced ally state
- [fix] Fix the forceload dimension and active-only filters only filtering the expanded detail, not the top-level party and player rows
- [remove] Drop the foreign key on `player_playtime_summary.player_minecraft_uuid`, so all-time playtime totals stay intact when a player is removed
- [add] Add the `import-playtime-from-stats` script, which backfills `player_playtime_summary` from Minecraft `stats/*.json` files

### @createrington/client (0.2.14 → 0.2.15)
- [add] Add a Tools → Allies admin page showing the synced fake-player party, allied parties with member badges, and active and pending qualified players
- [add] Show a player's ally qualification state (active, pending or not qualified) and allied party on the admin player overview tab
- [fix] Fix the forceload active-only and dimension filters leaving party and player rows with zero matching chunks in the top-level tables
- [fix] Fix the team member dialog causing scroll jumps on mobile when it opens

## v1.12.0 (2026-04-26)

### @createrington/server (1.11.0 → 1.12.0)
- [add] Add the "Nomads" test server (Create: Aeronautics proving phase) to the Discord server selection menu; picking it assigns the new Nomads role
- [add] Register Nomads Discord entities: new role, channels (feedback-bugs, chat, start-here, minecraft-chat), and category added to the Discord configuration

### @createrington/client (0.2.13 → 0.2.14)
- [add] Animate the sidebar navigation icons on hover, replacing the static Lucide icons
- [add] Add `useAnimatedHover` hook integration across all nav components (main, admin, crypto, owner, user menu) for consistent hover-triggered icon animation
- [add] Add sidebar trigger animation and polish collapsed-sidebar icon hover states

## v1.11.1 (2026-04-24)

### @createrington/client (0.2.12 → 0.2.13)
- [change] Replace Stratos65 and imahomen with diablothe2nd and Tetsuoken on the team page

## v1.11.0 (2026-04-24)

### @createrington/server (1.10.1 → 1.11.0)
- [change] Authenticate `/api/currency`, `/api/trains` and `/api/presence` with one self-signed JWT (`aud: "createrington-mod"` claim), replacing the shared-secret and mixed-auth schemes
- [change] Accept server-level mod tokens (no player UUID or name) on endpoints that don't require player context
- [remove] Remove the `/api/legacy/currency` and `/api/legacy/trains` endpoints now that all mod clients have migrated to the current API
- [add] Add an owner-only `owner` tRPC router to list, promote and demote admins and view the admin audit log, with an optional Discord notification on promotion and demotion
- [add] Add tRPC procedures and REST routes for admins to browse, search and view past assistant chat sessions with their full message history
- [add] Send an admin notification to the configured Discord channel when the cleanup removes a player for inactivity
- [add] Add a process-overdue action that lets admins process all overdue inactivity warnings in bulk
- [change] Show each player only once in the inactivity panel
- [change] Exclude admins from the inactivity cleanup
- [add] Add freeform highlights to the modpack changelog tool: titled description blocks shown above the mod lists in the changelog embed
- [security] Harden the mod API IP gate with a strict allowlist that rejects unrecognised origins, and remove the `fromUuid` shortcut route
- [security] Parse the Bearer prefix of Authorization headers strictly
- [security] Check SSO return-to URLs against an exact-origin allowlist instead of a regex
- [security] Use timing-safe comparison for shared secrets
- [security] Sanitise admin input on embed and FAQ mutations
- [security] Escape savepoint names in transactions
- [security] Guard ticket transcript paths against path traversal
- [change] Stop logging stack traces for expected 4xx errors and redact sensitive fields from request logs
- [security] Patch audit vulnerabilities via pnpm overrides for transitive dependencies
- [security] Reject nil-UUID fakeplayers in the playtime pipeline, so events from non-player entities no longer reach the database
- [refactor] Cache verified player IDs in memory so authenticated requests from returning players skip a database query
- [refactor] Guard Discord event handlers against unhandled promise rejections

### @createrington/client (0.2.11 → 0.2.12)
- [add] Add an owner-only admin management section where owners view, promote and demote admins, with confirmation dialogs and an audit feed
- [add] Add an admin-chat history page: a searchable, paginated list of past assistant sessions with a detail view of the full conversation
- [add] Add a one-click copy button to code blocks in assistant responses
- [add] Add a highlights section to the modpack changelog builder for titled description blocks that appear above the mod list
- [fix] Fix owner demote dialog close button and admin chat hover interaction issues
- [fix] Fix owner panel UI follow-ups: spacing, alignment, and responsive layout refinements

### @createrington/shared (1.1.1 → 1.1.2)
- [security] Restrict embed URL fields to `http://` and `https://` URLs, rejecting `javascript:`, `data:`, and `file:` URIs

## v1.10.1 (2026-04-23)

### @createrington/server (1.10.0 → 1.10.1)
- [refactor] Move transactional email from nodemailer (SMTP) to the Resend HTTP API: a single API key replaces host, port, user and pass, and existing templates work unchanged
- [refactor] Replace the inline Winston logger with the shared `@createrington/logger` package, keeping the same daily-folder rotation
- [refactor] Make the server-writable storage directory (ticket transcripts) configurable through the `STORAGE_PATH` env var

### @createrington/client (0.2.10 → 0.2.11)
- [change] Link each mod in the active structure pack to its CurseForge/Modrinth page, replacing the separate "Inspect" dialog button
- [fix] Fix the contact email on the privacy policy and terms of service to use the `createrington.com` domain instead of the old `create-rington.com`

### @createrington/api-types (0.1.0 → 0.1.1)
- [chore] Publish to the internal Gitea npm registry (`gitea.matejhoz.com`) instead of public npm; the README documents the `.npmrc` setup for consumers

## v1.10.0 (2026-04-22)

### @createrington/server (1.9.1 → 1.10.0)
- [add] Add up to 5 follow-up messages per auto-message, sent one after another after configurable delays (new `discord_auto_message_followup` table)
- [add] Accept an inline `followups` array in the `createMessage` and `updateMessage` tRPC mutations (an update replaces all existing follow-ups) and return them under each message in `getConfig`
- [change] Make the structure pack `current`, `pool`, and `rotationInfo` queries public, so the packs page loads for logged-out visitors

### @createrington/client (0.2.9 → 0.2.10)
- [add] Add the Parallel Worlds portal hero to `/packs`: an animated Nether portal with idle shimmer, hover glow, and reduced-motion support
- [add] Add a portal zoom overlay for pack voting: clicking the portal zooms in and reveals the voting cards inside the portal frame
- [change] Redesign the active pack panel with floating dust particles, a glow backdrop, and a call-to-action that opens the portal overlay when no pack is active
- [add] Add inline enable/disable and delete actions to the admin packs list, replacing the need to navigate into each pack to toggle state
- [add] Add Assistant sidebar trigger: the admin chat widget can now be opened from a sidebar menu item instead of only the floating bubble
- [change] Open the structure packs page to logged-out visitors
- [add] Add a follow-ups section to the auto-message dialog where admins can add, reorder, and remove timed follow-up messages
- [fix] Fix the chat input not staying visible when the mobile keyboard opens
- [change] Standardize the chevron rotation direction and transition timing across all collapsible sidebar sections
- [fix] Fix the maintenance cancel dialog getting stuck when the server status changes while it is open
- [chore] Update site logo with an enhanced version and remove the unused webp variant

## v1.9.2 (2026-04-20)

### @createrington/client (0.2.8 → 0.2.9)
- [change] Smooth the guide step transitions by animating content height changes, add a progress bar for mobile, and scroll only when the content anchor is above the viewport
- [change] Restyle guide cards with hover effects, gradient overlays, estimated reading time badges, and image zoom on hover
- [change] Widen the guide step sidebar, add hover states to non-active steps, and show a checkmark icon on the Finish button
- [add] Add new hero images (metro, space-station, royal-albert-hall) and update the site logo

### Other
- [add] Add a Remotion marketing video package (`marketing/`) that renders a multi-scene promotional video with optional soundtrack support
- [add] Add player render screenshots to the repository and update README with render examples
- [chore] Remove the startup delay script and simplify the root `dev` command to run all services concurrently without artificial delays

## v1.9.1 (2026-04-18)

### @createrington/server (1.9.0 → 1.9.1)
- [security] Fix an SSO open redirect (CWE-601): the SSO callback now re-validates every redirect target against the SSO whitelist

### @createrington/client (0.2.7 → 0.2.8)
- [chore] Internal cleanup, no behavior change

### @createrington/shared (1.1.0 → 1.1.1)
- [chore] Mark package as UNLICENSED with proprietary license

## v1.9.0 (2026-04-18)

### @createrington/server (1.8.1 → 1.9.0)
- [add] Add a `consumers` tRPC namespace with stable, versioned API contracts for external first-party apps (admin panel, bots)
- [add] Add the panel consumer procedure `presence.onlineByServer`, which returns the players currently online on a given server
- [add] Mount the panel router at `/trpc/consumers/panel` so external consumers can use natural procedure paths
- [add] Export `PanelRouter` type via new `./trpc/panel` package export for use by `@createrington/api-types`

### @createrington/api-types (new: 0.1.0)
- [add] Add the package, published to public npm: a single bundled `.d.ts` with typed tRPC router contracts for first-party consumer projects
- [add] Export the `PanelRouter` type for the admin panel to use with `@trpc/client`
- [chore] Publish to npm from CI on deploy when the version is bumped, skipping a version that is already published

## v1.8.1 (2026-04-18)

### @createrington/server (1.8.0 → 1.8.1)
- [change] Move all URLs and config defaults from `create-rington.com` to `createrington.com` (domain consolidation)
- [refactor] Consolidate welcome image URL to the `assets.createrington.com` subdomain
- [refactor] Extract `QueryBuilder` class from `base.queries.ts` into its own `query-builder.ts` module for better separation of concerns; no behaviour change

### @createrington/client (0.2.6 → 0.2.7)
- [change] Show the dedicated bot avatar (`createrington-bot.webp`) instead of the generic site logo across the admin chat
- [change] Move all URLs, env files, CSP directives, Open Graph meta tags, and render watermarks from `create-rington.com` to `createrington.com`
- [fix] Fix admin chat message spacing and the bot avatar not aligning with the bottom of the bubble
- [change] Fade in the admin chat timestamp and copy button on hover instead of animating the row height, reducing layout shift
- [change] Make mobile header sticky so the sidebar trigger and logo remain visible when scrolling

## v1.8.0 (2026-04-17)

### @createrington/shared (1.0.0 → 1.1.0)
- [add] Add a `content` field (plain message text, up to 2000 chars) to `embedDataSchema`, enabling Discord messages with text and no rich embed

### @createrington/server (1.7.2 → 1.8.0)
- [add] Accept a `content` field in all send, edit and preview embed mutations, allow content-only messages, and clear stale content, embeds and components on edit

### @createrington/client (0.2.5 → 0.2.6)
- [add] Add a "Content" textarea above the embed form in the embed builder for plain text message content
- [fix] Fix the typing indicator's spacing and entrance animation
- [fix] Show the copy button and timestamp on every chat message, not just on hover of grouped messages

## v1.7.2 (2026-04-16)

### @createrington/server (1.7.1 → 1.7.2)
- [security] Allow Cloudflare Insights scripts and connections in the Content Security Policy, fixing blocked analytics requests without weakening the policy elsewhere

### @createrington/client (0.2.4 → 0.2.5)
- [fix] Fix lists in AI assistant responses showing as unstyled flat text without bullets or numbers in the admin chat
- [fix] Show the admin chat "End session" button in destructive red with a matching hover state, distinct from neutral actions
- [fix] Fix the app requiring `unsafe-eval` in the Content Security Policy with Zod v4
- [fix] Fix the CSP meta tag in `index.html` to mirror the server policy, permitting Cloudflare Insights scripts and connections
- [fix] Fix uncontrolled-component console warnings from the `Select` and `Checkbox` inputs on `ApplyToJoin`

## v1.7.1 (2026-04-16)

### @createrington/server (1.7.0 → 1.7.1)
- [fix] Fix JWT verification failures and false token-theft revocations when a browser holds both a legacy host-only cookie and the newer domain-scoped cookie under the same name

## v1.7.0 (2026-04-16)

### @createrington/server (1.6.2 → 1.7.0)
- [add] Add cross-subdomain SSO: `/auth/sso/token` issues a short-lived `access_token` cookie so production and the dev subdomain share a session, active only when `COOKIE_DOMAIN` is set
- [add] Add player prompts: admins create Discord-modal prompts (questions, surveys, acknowledgements), send them to players and browse the stored responses in the admin UI
- [refactor] Split `db/schema.ts` into per-domain files (`schema/player.ts`, `schema/discord.ts`, `schema/crypto.ts`, `schema/auth.ts`, etc.); no behaviour change
- [chore] Add a CI test job that runs `pnpm test:unit` on every push, and bootstrap the server unit test suite

### @createrington/client (0.2.3 → 0.2.4)
- [add] Add admin Prompts pages to create, view and delete prompts (question text, response type, target role/channel, scheduling) and see each player's answers
- [change] Redesign the admin chat: consecutive messages from the same author are grouped, and tooltips, avatar display and copy-focus behaviour are improved
- [add] Load admin routes lazily with per-feature error boundaries, reducing the initial bundle size and containing render crashes to individual feature panels
- [change] Polish nav-user dropdown: refined layout, spacing, and avatar presentation in the sidebar user menu
- [change] Polish buttons with a press scale animation, a destructive-variant icon wiggle, and consistent cursor styling
- [fix] Fix browser-native controls (date pickers, number spinners) in inputs not respecting the dark theme
- [fix] Fix web chat accents: chat UI accent colors updated from blue to gold to match the site palette
- [fix] Fix the flash of unstyled content on initial web chat load; a skeleton now shows while data is in flight
- [fix] Fix a deleted player staying in the admin players list until a manual refresh
- [refactor] Migrate `ApplyToJoin` to React Hook Form + Zod validation

## v1.6.2 (2026-04-14)

### @createrington/server (1.6.1 → 1.6.2)
- [add] Add `POST /api/legacy/trains/crash`, which requires only server IP verification, so older mod builds keep reporting train crashes without a code update

## v1.6.1 (2026-04-14)

### @createrington/server (1.6.0 → 1.6.1)
- [add] Add `/api/legacy/currency` routes that mirror all `/api/currency` endpoints with flat responses, so pre-envelope mod clients keep working without a code update

## v1.6.0 (2026-04-14)

### @createrington/server (1.5.0 → 1.6.0)
- [add] Add the Createrington Assistant (admin chat) backend: `/api/admin-chat` routes forward admin requests to the claude-automation upstream over SSE, so browsers never see credentials
- [add] Add `POST /api/forceloads/sync` for the opac-teams Minecraft mod, which replaces the stored forceload state of the originating server with a full payload of player and party chunk data
- [change] Replace waitlist invitation tokens with a unique Discord invite per accepted applicant (valid 1 hour when auto-accepted, 7 days when manual) that triggers registration on join
- [add] Add a registration button to the invite DM so applicants register through a modal instead of running a slash command
- [change] Return `{ success, message, playerMessage?, data? }` from all `/api/currency` endpoints, a consistent shape for the Java client to parse
- [add] Require a valid mod JWT on `POST /api/trains/crash`, in line with other secured mod endpoints
- [change] Make `name` optional on `POST /api/currency/login`: it is ignored (the username always comes from the JWT), and mod clients that still send it keep working
- [add] Add `admin.forceloads` tRPC procedures with per-player and per-party chunk lists and stats for the admin dashboard
- [add] Add a scheduled waitlist cleanup that purges entries of applicants who never joined after receiving an invite, freeing the slot
- [security] Fix regex metacharacter injection in CLI scripts by escaping user-supplied strings
- [security] Move render page secret from query parameter to request header: avoids the secret appearing in server logs or browser history
- [refactor] Unify mod-api Maven artifact publishing under `createrington-api` and trigger publication on any version bump to `gradle.properties`
- [chore] Replace Node.js `--watch` with a chokidar-based dev watcher (`scripts/dev-watch.mjs`), ending spurious self-restarts on Windows

### @createrington/client (0.2.2 → 0.2.3)
- [add] Add a Forceloads admin page showing forceloaded chunks per player and per party, with sortable tables and stats cards
- [add] Add the Createrington Assistant chat bubble to the admin area, with streamed markdown replies, embed builder actions (`highlight`, `insert_embed`) and `@-mention` autocomplete for repos
- [add] Add footer with social links: site footer now includes Discord and CurseForge icon links
- [security] Reject Stripe checkout redirect URLs that don't match the expected Stripe hostname, preventing open-redirect abuse

## v1.5.0 (2026-04-11)

### @createrington/server (1.4.0 → 1.5.0)
- [add] Add `/profile`, `/activity`, and `/top` Discord slash commands that post rendered player stat cards (profile summary, playtime heatmap, and leaderboard podium)
- [add] Add render endpoints (`/api/render/profile`, `/api/render/activity`, `/api/render/top`, `/api/render/compare`) that serve the card pages for Discord embeds
- [add] Add the `generate-mod-api` generator, which builds typed Java records and endpoint constants from spec files; the first specs cover the `currency`, `presence`, and `trains` modules
- [add] Add API documentation generator script (`generate-api-docs`) that produces `docs/api-reference.md` from spec files and JSDoc source parsing
- [add] Add `/command-docs-panel` owner slash command that posts a persistent Discord embed listing all available commands, organised by group
- [change] Serve the Discord command docs for the guides from a new `public.discordCommands` tRPC router, so they stay in sync with the actual command registry
- [change] Improve `command-docs-panel` embed layout and design
- [chore] Skip the rotating status and structure pack rotation services in the dev environment, avoiding Discord and server side effects during local development
- [chore] Set up CI workflow for automated mod API library publishing to Maven when spec files change

### @createrington/client (0.2.1 → 0.2.2)
- [add] Add `ActivityRender`, `ProfileRender`, and `TopRender` headless pages used by the Discord slash commands to render player stat cards as images
- [add] Add a curated pool of verified skin poses for render card variety
- [change] Load the Discord commands guide from the server, so it always reflects the current command list
- [fix] Fix command docs tool to show an inline loading spinner while commands are being fetched
- [refactor] Switch profile and compare render pages to use the starlightskins API for Minecraft skin rendering, replacing the previous skinview3d library

## v1.4.0 (2026-04-10)

### @createrington/server (1.3.0 → 1.4.0)
- [add] Add the `admin.changelog.get` tRPC endpoint, which returns the raw content of `CHANGELOG.md` to authenticated admin clients

### @createrington/client (0.2.0 → 0.2.1)
- [add] Add a Changelog page to the admin area: a collapsible timeline of all release entries with a "Latest" badge on the most recent release
- [add] Show the app version in the sidebar footer as a link to the Changelog page for admins; hidden when the sidebar is collapsed
- [add] Add a Changelog shortcut for admins to the user dropdown, alongside the existing Admin Panel link
- [chore] Remove deprecated `baseUrl` from TypeScript config, eliminating compiler warnings
- [chore] Copy `CHANGELOG.md` to dist during the production build so the server can read it in deployed environments

## v1.3.0 (2026-04-10)

### @createrington/server (1.2.0 → 1.3.0)
- [add] Add a crypto net worth Discord leaderboard (`CRYPTO_NETWORTH`) that ranks players by total crypto portfolio value, refreshed hourly like the playtime leaderboard
- [fix] Fix the leaderboard refresh crashing when its Discord message was deleted externally; the message is now re-created
- [refactor] Make `serverId` optional in leaderboard config for leaderboards without a Minecraft server (like crypto)

## v1.2.0 (2026-04-09)

### @createrington/server (1.1.1 → 1.2.0)
- [add] Add `admin.inactivity` tRPC procedures: filterable warning lists, summary stats, manual resolve and remove actions, and a force-trigger for the cleanup cycle
- [add] Add owner-only `/force-inactivity-cleanup` Discord slash command to trigger the cleanup cycle on demand without waiting for the next scheduled run
- [fix] Stop the inactivity cleanup running on the dev deployment (dev.createrington.com, which runs with `NODE_ENV=production`)
- [refactor] Share one removal sequence (Discord kick, whitelist removal, player delete, warning marked removed) between the scheduled cleanup and the manual-remove endpoint
- [chore] Fix tsconfig `rootDir` and `baseUrl` deprecation errors

### @createrington/client (0.1.2 → 0.2.0)
- [add] Add an Inactivity Management admin tool with status tabs, a paginated warning table, stats cards, and dialogs to resolve or remove a warning (destructive actions in production only)
- [add] Add a Structure Packs voting page where players browse packs, see the active one, boost packs with votes, and inspect each pack's full mod list
- [add] Add an "Inspect" button to pack cards in the admin and player views that opens a scrollable list of all mods in the pack
- [change] Rework the admin tools page into a compact list grouped under collapsible category headers, replacing the icon grid
- [change] Simplify the chat new-message highlight to a single animation per message group, removing the border stitching that caused visual glitches
- [fix] Hide the browser-default spinner arrows on number inputs
- [fix] Fix the chat highlight animation shifting the layout

## v1.1.2 (2026-04-07)

### @createrington/server (1.1.0 → 1.1.1)
- [change] Stop FAQ auto-replies in the questions channel and standalone FAQ welcome messages from pinging users
- [add] Add `flags` support to the shared Discord message service so any caller can pass message flags (e.g. silent sends)

### @createrington/client (0.1.1 → 0.1.2)
- [change] Highlight new server chat messages per message group, in a bordered container that connects consecutive highlighted groups, replacing the per-row left bar
- [change] Clear chat highlights when the fade-out completes, so they no longer linger or disappear too early

### Tooling
- [chore] Set up pre-commit hook with Husky + lint-staged to auto-format staged files with Prettier
- [chore] Disable Husky in CI to avoid hook failures in workflows
- [chore] Update pnpm from 10.29.3 to 10.33.0

## v1.1.1 (2026-04-05)

### @createrington/client (0.1.0 → 0.1.1)
- [fix] Fix the teleport command copied from the admin player detail: it is now `/tp x y z` instead of `/tp username x y z`, matching the in-game format

## v1.1.0 (2026-04-05)

### @createrington/server (1.0.1 → 1.1.0)
- [add] Add a stat search for admins: find any Minecraft item key and compare its counts across categories (e.g. picked up vs crafted) for all players
- [add] Store a player's logout position (x/y/z coordinates and dimension) on disconnect, to show their location in the admin panel
- [fix] Validate mod position payload fields and preserve logout position during graceful server shutdown

### @createrington/client (0.0.1 → 0.1.0)
- [add] Add a Stat Search admin tool page with item autocomplete, a sortable comparison table, and suspicious-pattern highlighting (e.g. high pickup but zero crafted)
- [add] Show an offline player's last known coordinates and dimension in the admin player header, with a one-click `/tp` command copy button
- [add] Add Stat Search entry to the admin tools grid

## v1.0.1 (2026-04-04)

### @createrington/server (1.0.0 → 1.0.1)
- [security] Tighten metadata validation on the bans, strikes, and waitlist endpoints to accept only primitives (`string | number | boolean | null`), preventing arbitrary object injection
- [change] Return human-readable relative time (e.g. "2 hours 15 minutes") in daily reward cooldown error responses instead of raw error strings
- [change] Rebalance the memecoin price engine to prevent upward drift, with stronger correction and no upward bias in the low and micro price tiers
- [security] Bump nodemailer from v7 to v8 and add dependency overrides to resolve all pnpm audit vulnerabilities
- [chore] Skip AI article generation on dev deployments to avoid unnecessary OpenAI API costs

### @createrington/client (0.0.0 → 0.0.1)
- [fix] Fix vertical scroll bleed on player tabs mobile menu by adding `overflow-y-hidden`
- [change] Replace broken `SignalZero` icon with `WifiOff` on the online players page offline state
