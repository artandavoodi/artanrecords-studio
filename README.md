# Artanrecords Studio

## Searchable Help Center - 2026-12-06

Help Center groups release preparation, agreements, income, account controls and
Studio guidance. Its local search ranks configured topics and descriptions,
ignores configured question words and labels related matches when no exact
combination matches. It does not search private artist records or create a support
ticket. All topics remain in the initial markup, and the label contact action
remains available when a search has no matches.
Content and destinations are owned by the Help Center page in `content/site.json`;
`app/help-center.mjs` and `app/help.css` own the reusable renderer, search behavior,
article navigation and layout. Studio's adapters bind the approved search field,
matcher and theme-aware action icons. Control Center pins those same components
and supplies its own staff topics; its full Help document is generated from that
topic collection. The shared Settings and agreement systems are unchanged.

## Verification and release priorities - 2026-12-05

The linked backend reports the private invitation portal and real agreement
issuing enabled. This confirms service configuration, not legal approval of any
particular document, email delivery or a new signature. Control Center prepares
and fixes a reviewed version, records the label signature, sends a recipient-bound
invitation, receives the artist signature and separately approves Studio access.
Silver includes Studio; Gold and Platinum include Studio Pro while qualifying
access remains active. Public plan data and Studio consume identical plan bytes.
Issued and signed records retain their original identity snapshot; reviewed
corrections synchronize only eligible draft records.

Production priorities still requiring completion, in order:

1. Finish private identity/tax collection, authorized Control Center review,
   retention/deletion controls and safe document handling before enabling uploads.
   The prepared private verification migration is not deployed or enabled.
2. Connect and test the confirmed existing SMS provider before offering phone
   verification. Contact-number saving must not imply a verified number.
3. Confirm release delivery and accounting providers before exposing distribution,
   payable balances or withdrawals. Release review is not store delivery.
4. Repeat the real invitation-to-access journey with the user at each approved
   step, including expiry/recovery and actual inbox delivery. Automated fixtures
   validate behavior but do not establish live delivery or legal validity.

## Guided workspace and invitation-only sign-in - 2026-11-29

The workspace has no copyright footer; the separately owned invitation reader
keeps its document footer. Sidebar order is Artist profile, Account, Settings,
Help Center. Account is a standalone private page at `/account/manage/`, not a
Settings tab; old `/settings/#security` links redirect there. Guidance and label
contact links live in Help Center.
Subscription & billing remains implemented but hidden through its configured
visibility flag, including direct hashes and keyboard navigation.
Account email is displayed as output; changes use the existing verified email
change flow through the adjacent edit icon. Sign out is a borderless text-and-icon
action using the shared destructive palette token. Phone entry reuses the country calling-code registry and validator;
it is contact data, not SMS verification. Private document and tax collection
requires a separately tested backend review service before it can be enabled.
The dedicated Artist profile icon is registered separately from Account and
remains marked pending artwork; both use the same global icon dimensions.
Agreement tabs provide their own context without repeated panel headings.

Home separates Overview, Shortcuts and Access. Recent drafts are owner-scoped;
Settings > Overview controls shortcut visibility and order using the existing
private preference service. Navigation uses the registered Home vector and keeps
the collapsed toggle gap equal to the gap between navigation groups.

Release preparation starts with Single, EP or Album, then Details, Artwork,
Tracks and Review. The existing metadata, artwork and master-upload services stay
authoritative. Saving is private; submitting creates a review revision, not a
delivery or publication. Distribution, financial reporting and payouts remain
unconnected. The editor keeps preview and tool scrolling within a bounded canvas;
its icon controls consume the canonical top-label tooltip primitive.

`content/account.json.authentication` controls public signup and Google visibility.
Both are hidden for the current invitation-only rollout, not deleted. Password
sign-in, recovery and the approved agreement activation handoff remain available.
These presentation flags do not replace backend workspace admission or change
the underlying shared account identity. Sign-in copy is Studio-specific.
GitHub validation runs all Chromium views on Linux and all WebKit views on macOS.
CI's loopback-only static server serves the built checkout; local previews are
not replaced or reused by that job. Failure traces contain synthetic test records.

## Revenue Shares and Domains - 2026-11-01

Business navigation and the `/shares/` page both use **Revenue Shares**.
Studio owns its interface in `app/shares*`, values in `app/share-values.js` and
copy in `content/revenue-shares.json`. The shared backend owns contributors,
role-specific contributions, versioned proposals, invitation responses and audit
records. Projects read titles from portfolio `details`, not a parallel title
column. Track scope requires stable IDs from the selected release draft.

Percentages are exact integer basis points of the Project Artist Pool. Credits
remain release-owned and do not grant financial rights. Proposed terms link to
immutable shared agreement versions; `/agreements/` lists those drafts separately
from executed contracts. Accepting a proposal does not execute an agreement or
activate a share. Participants see their own delivered terms without a paid plan.
Invitation preparation does not claim delivery. Verified mail transport, legal
execution, reconciled allocations, statements and payments remain gated.

`Settings → Domains` separates Website and Store into keyboard-accessible tabs,
with connection steps, independent private requests and pending cancellation.
It does not create a shop for a website request or perform DNS/TLS provisioning.
The backend enforces distinct hostnames and up to 100 requests per creator.
`content/domains.json` owns presentation; `app/domain-values.js` owns hostname
normalization; the existing creator-domain table remains the record owner.
Legacy Store domain links redirect to Settings. Domain controls are not part of
Artist profile. No account card, bank or tax data is collected by either feature.

Canonical icon slots are registered in Control Center and pinned by the Studio
icon manifest. Missing artwork stays a theme-aware dot with availability false;
no unrelated vector substitutes for a contributor role or workflow action.
Public explanation belongs to the website's Revenue Shares and Custom Domains
pages; operational details belong to the corresponding Docs guides. Private
Studio routes and account records remain outside the public sitemap.

## Subscription and presentation update - 2026-10-26

Settings separates Subscription & billing from Artist payout setup. Subscription
status comes from the account-scoped server procedure, not editable Auth metadata;
only verified, active/trialing and unexpired access displays Pro. Checkout, card
collection and recurring charges remain disabled pending approved commercial terms
and provider integration. The supplied commerce briefs contain no Studio Pro
price in this historical checkpoint. Current terms are owned by the shared
`assets/data/studio-plans.json`, not this historical note.

Graphics supports a bounded custom palette, mutually exclusive surface assignments
and the logo target. Public theme/colour application remains opt-in. Appearance
reuses pinned Neuroartan breathing-circle and matte components; company/custom
themes enable those controls, while unsupported cinematic video and shader
controls stay disabled. Reduced-motion preferences disable breathing animation.

## Creator Store foundation

`/store/` provides private store preparation, product and collection drafts,
a link to domain settings and a gated finance notice. Drafts belong to the
verified account's stable creator/store IDs; table policies, composite foreign
keys and restricted column grants enforce ownership on the shared backend.
The canonical backend migration belongs to the existing artan-store repository,
not a second database or a new Supabase account. No existing storefront is moved.

Public route and commerce contracts are owned by Artanrecords
`docs/assets/data/commerce.json` and distributed through the checksum-verified
foundation; Studio copy and field configuration are owned by `content/commerce.json`.
Domain requests are not connected domains. Public shops, product publication,
DNS/TLS activation, seller onboarding, company collection, commissions and
withdrawals remain disabled pending their documented server and approval gates.
`tools/commerce.test.mjs` and the Store browser cases cover this boundary.

## Development Registration

Every major and minor development change must follow the canonical [Control Center development-registration policy](https://github.com/artandavoodi/control-center/blob/main/docs/development-registration.md). Commit in the owning repository; never copy code, tokens or vectors to register a change. Private repository history remains private until its authorized connector is available.

## Shared Platform Controls

The Studio wordmark uses the approved shared header dimensions imported from
`brand-header.tokens.css`. Do not add local size multipliers. Shared logo artwork
remains unchanged. Public artist links use `https://artanrecords.com/{username}/`;
the username and its label-approval requirement remain unchanged.

Studio owns its stationary header and copyright-only footer in
`app/shell-render.mjs`; marketing navigation does not own platform identity.
Workspace column dividers belong to the full-height rail, not its inner sticky
scroller. Studio hides scrollbar tracks while preserving native scrolling.
Search artwork travels to the menu position before registered close artwork is
revealed; primitive normalization must never discard that artwork.
Public Studio notices are authored in Artanrecords website's
`docs/assets/data/studio-legal.json`, published there, and imported through the
foundation manifest. Legacy Studio notice routes read that same source and are
not indexed. Privacy controls remain available in Settings, not the footer.

Neuroartan owns the consent panel, theme engine, radio and toggle primitives,
appearance markup, and category vectors imported under `app/neuroartan/`.
Run `node tools/sync-platform.mjs --sync` only against a committed Neuroartan
website source. `app/platform-manifest.json` pins the exact revision and hashes;
normal builds verify the snapshot without reading neighbouring repositories.
Do not edit those distributions or replace their vectors locally.

Studio's adapter owns its legal routes and storage policy: optional preference
memory permits persistent browser storage; otherwise interface choices remain
in tab-session storage. Consent records are necessary storage. Account preference
sync and the supported background-rendering engines are connected through the
verified shared appearance sources. Commercial plan and
service explanations belong to the public website and Docs, not workspace pages.

## Next Platform Priorities

These remain open, not implied by the public interface: isolated account and artist
membership activation; secure release assets and provenance; versioned agreements
and signing; distributor-neutral catalogue management; reconciled statement imports;
auditable royalty accounting; verified payout onboarding; account-owned support
requests; permission-aware private search; and hosted recovery/accessibility tests.
No balances, signed agreements, payout readiness or analytics should be fabricated
to fill an empty workspace. Public metadata describes available capabilities only.

## Platform Shell

Workspace navigation is owned by content/platform.json. Desktop uses a collapsible
rail; compact views use the same icon-driven destinations in the menu. Settings
provides appearance, privacy, account-security access and connection status.
The public overview carries SoftwareApplication metadata; private workspace
routes remain noindex. manifest.webmanifest prepares standalone browser launch;
there is no offline cache or service worker storing private records.

The approved shared Store identity, private profiles, metadata drafts and selected
public artist snapshots are connected. Streaming imports, royalty accounting,
payout onboarding and secure signing remain separate activation gates. No balances,
streaming totals, signed contracts or payment readiness are simulated.

## Account Upgrade, October 18, 2026

Header account/search tools now occupy the label's canonical action slot and inherit
its scroll collapse. Search and account access mount as native dialogs outside main.
Store search ranking, focus notifications, dialog scroll restoration, close-button
primitive and presentation rules are pinned in app/design-manifest.json. Refresh
that distribution explicitly with node tools/build-app.mjs --sync-design; never
manually edit app/shared/. Search indexes public guidance only, not artist records.

Studio-owned application modules are in app/ and backend preparation is in supabase/. The shared label shell remains pinned and checksum-verified. The duplicate body logo is removed; public search, account routes, private profile and release-draft clients, cookie choices and legal notices are implemented locally. Public introduction and legal pages are indexable; workspace routes are not.

On October 20 the owner approved the existing Store project for shared identity
and isolated Studio records; Neuroartan remains a separate identity system.
Google and email account clients use that approved shared configuration. Phone,
Stripe Connect, financial reporting and digital signatures remain inactive.
Selected public images were connected on October 23 with hosted isolation tests;
private buckets were not made public. See supabase/README.md for the exact scope.
A build or mock test is not evidence of every hosted account or business journey.

Target domain:

`https://studio.artanrecords.com`

## Purpose

Artanrecords Studio is the artist account and operational platform under development.

Long-term areas may include:

- Overview
- Releases
- Analytics
- Royalties
- Statements
- Payouts
- Agreements
- Profile
- Settings
- secure tax/payment onboarding

## Current status

Foundation only.

Do not present unfinished functionality as operational.

Do not create fake:

- balances
- royalties
- payouts
- analytics
- agreements
- artist data
- authentication

## Architecture requirement

Studio must not be permanently constrained to static-only hosting.

Its future architecture must be capable of supporting:

- authentication
- server-side authorization
- private artist data
- tenant isolation
- secure documents
- audit logs
- financial records
- APIs/databases where justified

## Design

### Bank and payout settings

The owner approved platform-collected store payments using Stripe Connect separate
charges and transfers on 2026-10-25. `content/bank.json` records that decision but
does not activate a financial service. Commission, withdrawal minimum and currency
remain unset; the illustrative 15% is not a policy. Recording royalties remain a
separate source from settled store sales.

Private billing addresses belong to Settings > Addresses, using the existing
owner-only address table. Settings > Payment & payout methods is reserved for
secure provider onboarding; never collect raw bank, card or identity documents
in public profile fields. Business > Bank owns Overview, Earnings, Analytics and
Withdrawals. The legacy `/payments/` entry links to its Settings destination.

Live activation still requires the owner's Artanrecords Stripe business-account
registration, supported-country and Connect configuration, approved commercial
terms, a server-owned financial ledger, signed idempotent webhook processing,
reconciliation and tested withdrawal authorization. The current Bank view has no
financial data source and deliberately presents unavailable balances, no charts
and a disabled withdrawal action. Account return redirects are not verification.
Do not activate these views by changing a client flag or infer money permissions
from an artist tier. Existing Store checkout and Stripe accounts are unchanged.

`app/bank.js` submits a private payout application through the authenticated
database procedure. Artists remain inside Studio and receive an under-review
status; the enabled CEO owner reviews applications in Control Center. No Stripe
handoff is created. Bank/card numbers, tax identifiers and identity documents
are not collected. Approval requires trusted provider evidence, whose connector
is not yet implemented; live money movement remains disabled. Browser fixtures
verify interface behaviour, not provider approval or financial activation.

Studio should use the Artan Records shared visual foundation while prioritizing:

- clarity
- trust
- legibility
- accessibility
- responsive operation
- precise financial presentation

It should not become generic SaaS or fintech in appearance.

## Deployment

This directory deploys independently to:

`studio.artanrecords.com`

Payout applications stay internal. Secure bank/tax intake and the trusted provider-evidence connector remain launch gates; an internal review is not provider verification. Live payments and withdrawals remain disabled.

Private account email and contact phone are managed in Settings > Account security. Profile saves cannot clear the private phone or change verification status. Public contact links remain separate, artist-selected metadata.

Artist colours have explicit optional targets for icons, header fade and header ribbon, saved by the owner-only graphics RPC. Unshared colours do not enter the public projection. Existing unassigned palettes preserve their prior mapping.

## Agreements: non-binding rehearsal foundation (historical)

Control Center owns private agreement drafting and the shared rehearsal controls.
Studio imports those controls from a committed revision with build-time checksum
verification. The shared backend stores immutable terms, bounded PNG test-signature
images, their server-computed hashes, per-section initials and ordered review events.
These are test records, not executed contracts or entitlement evidence.

1. In Control Center > Agreements, request rehearsal details for a verified artist.
2. In Studio > Agreements, select the non-binding rehearsal request and submit
   fictional contracting details; the real details request remains separate.
3. In Control Center, review that exact details version, select a private draft
   and offer a test invitation. This makes it available in Studio, not by email.
4. In Studio, read the frozen document, initial every section, upload a test PNG
   and explicitly confirm its non-binding purpose before recording it.
5. In Control Center, review the artist record and record the label's test PNG
   against the same frozen document. Review and archive are separate actions.
6. Download the readable PDF copy. Closing the rehearsal request
   preserves its archive and permits a new test; it cannot activate a partnership.

The hosted rehearsal completed these stages with fictional details and TEST ONLY
images on 2026-11-02. Browser fixtures separately cover cross-device interface
behaviour; database isolation tests cover authorization and immutable records.
Neither test substitutes for legal review or a real recipient's informed consent.

This foundation originally shipped with real issuance disabled; the current
configuration is recorded above. For each real agreement, complete and review the legal
parties and commercial terms; implement authenticated recipient delivery with
revocation and expiry; finalize the human-readable signed document and its evidence
package; establish retention and recovery procedures; and verify the complete real
execution path separately. PDF copies contain the fixed document, recorded signature
images, initials and activity. Images can be drawn or uploaded, cropped locally and
reviewed before submission. A PDF copy is not a cryptographic PDF signature and
does not claim Scrive-equivalent identity assurance or qualified signatures.

The signing guide keeps the fixed document visible, advances after valid
initials and keeps drawn/typed/uploaded signature preparation available. Navigation scrolls
smoothly unless reduced motion is requested; full-document reading is also
available. The artist signer name is read-only and comes from the reviewed
contract-details version. Submitted legal identity stays locked during address
corrections; an authorized identity change requires closing and reissuing the
request. The current intake includes date of birth; its required-field policy is
owned by `content/agreement-intake.json`, not this historical foundation description.
Studio separates **Review & sign** from **Legal identity** so the signing invitation
is not confused with the once-requested identity form. Existing deep links remain
unchanged.

## Invitation-only signing

`/invitation/` is a separately built entry point. It does not load the Studio
application, sidebar, settings or workspace tools. Its Supabase session uses a
separate necessary-session storage key. A verified invitation is required before
the requested legal intake or shared focused signing reader is mounted.

The original backend migration defaulted to disabled. Deployment requires its
restricted `contract_recipient` role, custom access
token hook and verified code delivery through the existing email provider. Both
new-user confirmation and passwordless email templates must display the OTP while
preserving existing confirmation links. Do not enable invitations before testing
that an invited token cannot call Studio APIs directly.

Control Center creates invitations from reviewed public enquiries and prepares a
recipient-bound draft through the existing iCloud sender. Creating or copying an
invitation is not email delivery. The invitation token is hashed in the database,
bound to the verified recipient and removable through revocation; it grants no
subscription, partnership or Studio workspace. Real contract issuance and later
Studio activation remain subject to the existing legal/execution safeguards.
